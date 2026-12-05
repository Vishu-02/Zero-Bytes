"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  directLoginWithRole,
  getCurrentUserProfile,
  loginWithPassword,
  logoutSession,
} from "@/lib/api";
import {
  clearAuthSession,
  getStoredAccessToken,
  getStoredUserJson,
  saveAuthSession,
} from "@/lib/auth-storage";
import type { AuthUserProfile, LoginRequest, UserRole } from "@/lib/contracts";

interface AuthContextValue {
  user: AuthUserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<AuthUserProfile>;
  directLogin: (role: UserRole) => Promise<AuthUserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<AuthUserProfile | null>(null);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;

    async function hydrate() {
      const token = getStoredAccessToken();
      if (!token) {
        if (active) {
          setUser(null);
          setAccessToken(null);
          setIsLoading(false);
        }
        return;
      }

      const cachedJson = getStoredUserJson();
      if (cachedJson && active) {
        try {
          setUser(JSON.parse(cachedJson) as AuthUserProfile);
          setAccessToken(token);
        } catch {
          // Ignore malformed cache
        }
      }

      try {
        const freshProfile = await getCurrentUserProfile();
        if (!active) return;
        setUser(freshProfile);
        setAccessToken(token);
      } catch {
        if (!active) return;
        clearAuthSession();
        setUser(null);
        setAccessToken(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = React.useCallback(async (payload: LoginRequest) => {
    const response = await loginWithPassword(payload);
    saveAuthSession(
      response.access_token,
      JSON.stringify(response.user),
      Boolean(payload.remember_me),
    );
    setAccessToken(response.access_token);
    setUser(response.user);
    return response.user;
  }, []);

  const directLogin = React.useCallback(async (role: UserRole) => {
    const response = await directLoginWithRole(role);
    saveAuthSession(
      response.access_token,
      JSON.stringify(response.user),
      true,
    );
    setAccessToken(response.access_token);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = React.useCallback(async () => {
    await logoutSession();
    clearAuthSession();
    setAccessToken(null);
    setUser(null);
    router.push("/login");
  }, [router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      isLoading,
      isAuthenticated: Boolean(user && accessToken),
      login,
      directLogin,
      logout,
    }),
    [user, accessToken, isLoading, login, directLogin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
