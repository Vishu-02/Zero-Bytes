const TOKEN_STORAGE_KEY = "docuproof:auth-token";
const USER_STORAGE_KEY = "docuproof:auth-user";

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return (
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function saveAuthSession(
  token: string,
  userJson: string,
  rememberMe: boolean,
): void {
  if (typeof window === "undefined") return;
  try {
    clearAuthSession();
    const target = rememberMe ? window.localStorage : window.sessionStorage;
    target.setItem(TOKEN_STORAGE_KEY, token);
    target.setItem(USER_STORAGE_KEY, userJson);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function getStoredUserJson(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return (
      window.localStorage.getItem(USER_STORAGE_KEY) ||
      window.sessionStorage.getItem(USER_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}
