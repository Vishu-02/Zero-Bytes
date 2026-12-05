"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileBadge2,
  LockKeyhole,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";

import { Brand } from "@/components/layout/brand";
import { AuthProvider, useAuth } from "@/components/providers/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DocuProofApiError,
  registerVerifier,
  requestPasswordReset,
} from "@/lib/api";
import type { UserRole } from "@/lib/contracts";
import { cn } from "@/lib/utils";

const ROLE_OPTIONS: {
  role: UserRole;
  title: string;
  description: string;
  icon: typeof FileBadge2;
}[] = [
  {
    role: "issuer",
    title: "Issuer",
    description:
      "For authorised institutions and administrators who create and digitally sign certificates.",
    icon: FileBadge2,
  },
  {
    role: "verifier",
    title: "Verifier",
    description:
      "For users who need to check the authenticity of certificates and documents.",
    icon: ScanSearch,
  },
];

function LoginScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, login, directLogin } =
    useAuth();

  const [selectedRole, setSelectedRole] = React.useState<UserRole>("verifier");
  const [mode, setMode] = React.useState<"login" | "register" | "forgot">(
    "login",
  );
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberMe, setRememberMe] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/console");
    }
  }, [authLoading, isAuthenticated, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    if (mode === "forgot") {
      setSubmitting(true);
      try {
        const res = await requestPasswordReset({ email: trimmedEmail });
        setSuccessMsg(res.message);
      } catch (err) {
        setErrorMsg(
          err instanceof DocuProofApiError
            ? err.message
            : "Unable to request password reset.",
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < (mode === "register" ? 8 : 6)) {
      setErrorMsg(
        mode === "register"
          ? "Password must be at least 8 characters."
          : "Please enter your password.",
      );
      return;
    }

    if (mode === "register") {
      if (fullName.trim().length < 2) {
        setErrorMsg("Please enter your full name.");
        return;
      }
      setSubmitting(true);
      try {
        await registerVerifier({
          email: trimmedEmail,
          password,
          full_name: fullName.trim(),
        });
        setSuccessMsg(
          "Verifier account created. You can now sign in with your credentials.",
        );
        setMode("login");
        setSelectedRole("verifier");
      } catch (err) {
        setErrorMsg(
          err instanceof DocuProofApiError
            ? err.message
            : "Could not create verifier account.",
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await login({
        email: trimmedEmail,
        password,
        remember_me: rememberMe,
        requested_role: selectedRole,
      });
      router.replace("/console");
    } catch (err) {
      setErrorMsg(
        err instanceof DocuProofApiError
          ? err.message
          : "Authentication failed. Please check your credentials.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectLogin(role: UserRole) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedRole(role);
    setSubmitting(true);
    try {
      await directLogin(role);
      router.replace("/console");
    } catch (err) {
      setErrorMsg(
        err instanceof DocuProofApiError
          ? err.message
          : "Direct login failed. Please check the backend connection.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-slate-100 lg:grid lg:grid-cols-12">
      {/* Left cybersecurity brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-gradient-to-br from-[#0b1220] via-[#0f1b2e] to-[#0b1220] p-10 lg:col-span-5 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(14,116,144,0.45), transparent 50%), radial-gradient(circle at 80% 80%, rgba(6,182,212,0.22), transparent 45%)",
          }}
          aria-hidden="true"
        />

        <div className="relative">
          <Brand variant="dark" />
        </div>

        <div className="relative space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Ed25519 · OCR Forensics · RBAC
          </div>
          <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-white">
            Secure Document Verification Starts Here
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Role-separated access for authorised educational certificate issuers
            and independent document verifiers. Every signature check and
            forensic audit is enforced server-side.
          </p>

          <ul className="space-y-3 pt-2 text-xs text-slate-300">
            <li className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-cyan-300"
                aria-hidden="true"
              />
              Authoritative roles verified from trusted server-side profiles
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-cyan-300"
                aria-hidden="true"
              />
              Issuer private signing keys remain isolated on the backend
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-cyan-300"
                aria-hidden="true"
              />
              Shared PostgreSQL audit trail across all team workstations
            </li>
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-xs text-slate-400">
          <span>DocuProof · Zero-Bytes</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to overview
          </Link>
        </div>
      </div>

      {/* Right authentication card */}
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] px-4 py-10 text-foreground sm:px-6 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Brand variant="light" />
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Overview
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:p-8">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                {mode === "login"
                  ? "Console sign in"
                  : mode === "register"
                    ? "Verifier registration"
                    : "Account recovery"}
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                {mode === "login"
                  ? "Secure Document Verification Starts Here"
                  : mode === "register"
                    ? "Create a Verifier account"
                    : "Reset your password"}
              </h2>
              <p className="text-sm text-muted">
                {mode === "login"
                  ? "Select your role and sign in with your DocuProof credentials."
                  : mode === "register"
                    ? "Public registration creates Verifier accounts only. Issuer accounts are provisioned by administrators."
                    : "Enter your account email to receive a password reset link."}
              </p>
            </div>

            {mode === "login" ? (
              <div
                className="mt-6 grid grid-cols-2 gap-3"
                role="radiogroup"
                aria-label="Select login role"
              >
                {ROLE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = selectedRole === option.role;
                  return (
                    <button
                      key={option.role}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSelectedRole(option.role);
                        setErrorMsg(null);
                      }}
                      className={cn(
                        "flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        active
                          ? "border-primary bg-primary/[0.06] text-foreground"
                          : "border-border bg-surface-2 text-muted hover:border-border-strong hover:text-foreground",
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Icon
                          className={cn(
                            "h-4 w-4",
                            active ? "text-primary" : "text-muted",
                          )}
                          aria-hidden="true"
                        />
                        {option.title}
                      </span>
                      <span className="mt-1.5 text-[11px] leading-snug text-muted">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {errorMsg ? (
              <Alert variant="error" title="Authentication error" className="mt-5">
                <span className="inline-flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {errorMsg}
                </span>
              </Alert>
            ) : null}

            {successMsg ? (
              <Alert variant="success" title="Success" className="mt-5">
                <span className="inline-flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {successMsg}
                </span>
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {mode === "register" ? (
                <div>
                  <label
                    htmlFor="full_name"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    Full name
                  </label>
                  <Input
                    id="full_name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                  />
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-xs font-medium text-foreground"
                >
                  Email address
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@institution.edu"
                />
              </div>

              {mode !== "forgot" ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-xs font-medium text-foreground"
                    >
                      Password
                    </label>
                    {mode === "login" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="text-xs font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:underline"
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "register" ? "new-password" : "current-password"
                      }
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {mode === "login" ? (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary/40"
                  />
                  Remember me on this device
                </label>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting
                  ? "Please wait…"
                  : mode === "login"
                    ? `Sign in as ${selectedRole === "issuer" ? "Issuer" : "Verifier"}`
                    : mode === "register"
                      ? "Create Verifier account"
                      : "Send reset link"}
              </Button>
            </form>

            {mode === "login" ? (
              <div className="mt-5 rounded-xl border border-dashed border-border-strong bg-surface-2 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Direct login (no password required)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={submitting}
                    onClick={() => void handleDirectLogin("issuer")}
                    className="w-full"
                  >
                    <FileBadge2 className="h-4 w-4" aria-hidden="true" />
                    Direct Issuer
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={submitting}
                    onClick={() => void handleDirectLogin("verifier")}
                    className="w-full"
                  >
                    <ScanSearch className="h-4 w-4" aria-hidden="true" />
                    Direct Verifier
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
              {mode === "login" ? (
                <p>
                  Need a Verifier account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:underline"
                  >
                    Register as Verifier
                  </button>
                </p>
              ) : (
                <p>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:underline"
                  >
                    Back to sign in
                  </button>
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginScreen />
    </AuthProvider>
  );
}
