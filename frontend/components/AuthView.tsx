"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react";
import PublicHeader from "@/components/layout/PublicHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  AuthUser,
  getCurrentUser,
  getStoredAccessToken,
  loginUser,
  logoutUser,
  registerUser,
} from "@/lib/api";

type AuthMode = "login" | "register";

interface AuthViewProps {
  initialMode?: AuthMode;
}

const TRUST_PILLARS = [
  {
    title: "Escrowed Security Deposits",
    detail:
      "Deposits are held transparently before bidding opens and automatically adjusted or refunded on settlement.",
  },
  {
    title: "Expert-Verified Provenance",
    detail:
      "Every consigned lot undergoes independent specialist inspection and valuation before listing.",
  },
  {
    title: "KYC-Protected Marketplace",
    detail:
      "Verified buyer and seller identities safeguard every bid, insured dispatch, and payout.",
  },
];

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-secondary)]/70 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

export default function AuthView({ initialMode = "login" }: AuthViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const queryMode = searchParams.get("mode");
  const resolvedInitial: AuthMode =
    queryMode === "register"
      ? "register"
      : queryMode === "login"
        ? "login"
        : initialMode;

  const [modeOverride, setModeOverride] = useState<{
    base: string | null;
    mode: AuthMode;
  } | null>(null);
  const mode: AuthMode =
    modeOverride && modeOverride.base === queryMode
      ? modeOverride.mode
      : resolvedInitial;

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [existingUser, setExistingUser] = useState<AuthUser | null>(null);

  // Login form state
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form state
  const [username, setUsername] = useState("");
  const [legalFirstName, setLegalFirstName] = useState("");
  const [legalLastName, setLegalLastName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");

  useEffect(() => {
    const token = getStoredAccessToken();
    if (!token) return;
    let cancelled = false;
    getCurrentUser()
      .then((res) => {
        if (!cancelled && res.data) {
          setExistingUser(res.data);
        }
      })
      .catch(() => {
        // Ignore expired or invalid stored token
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function switchMode(nextMode: AuthMode) {
    setModeOverride({ base: queryMode, mode: nextMode });
    setErrorBanner(null);
    setFieldErrors({});
  }

  function applyApiError(err: unknown) {
    if (err instanceof ApiError) {
      setErrorBanner(err.message);
      const nextFields: Record<string, string> = {};
      for (const issue of err.errors) {
        if (issue.field && !nextFields[issue.field]) {
          nextFields[issue.field] = issue.message;
        }
      }
      setFieldErrors(nextFields);
      toast({
        title: "Authentication error",
        description: err.message,
        variant: "error",
      });
      return;
    }
    const msg =
      err instanceof Error
        ? err.message
        : "Unable to reach the server. Please verify the backend is running.";
    setErrorBanner(msg);
    toast({ title: "Connection error", description: msg, variant: "error" });
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorBanner(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (!identifier.trim()) {
      nextFieldErrors.identifier = "Email or username is required";
    }
    if (!loginPassword) {
      nextFieldErrors.password = "Password is required";
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginUser({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      toast({
        title: `Welcome back, ${res.data?.user.legal_first_name || "member"}`,
        description: "Redirecting to your dashboard.",
        variant: "success",
      });
      router.push(res.data?.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      applyApiError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorBanner(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9_]{3,64}$/.test(cleanUsername)) {
      nextFieldErrors.username =
        "Use 3–64 characters: letters, numbers, or underscores only";
    }
    if (!legalFirstName.trim()) {
      nextFieldErrors.legal_first_name = "Legal first name is required";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextFieldErrors.email = "Enter a valid email address";
    }
    if (!/^\+?[0-9]{10,15}$/.test(mobileNo.trim())) {
      nextFieldErrors.mobile_no =
        "Enter 10–15 digits (optional leading +), e.g. +919898587979";
    }
    if (registerPassword.length < 8) {
      nextFieldErrors.password = "Password must be at least 8 characters";
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerUser({
        username: cleanUsername,
        legal_first_name: legalFirstName.trim(),
        ...(legalLastName.trim()
          ? { legal_last_name: legalLastName.trim() }
          : {}),
        mobile_no: mobileNo.trim(),
        email: email.trim(),
        password: registerPassword,
        ...(dateOfBirth ? { date_of_birth: dateOfBirth } : {}),
      });
      toast({
        title: `Account created for @${res.data?.user.username}`,
        description: "Redirecting to your dashboard.",
        variant: "success",
      });
      router.push(res.data?.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      applyApiError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOutExisting() {
    setSubmitting(true);
    try {
      await logoutUser();
      setExistingUser(null);
      toast({ title: "Signed out successfully", variant: "success" });
    } finally {
      setSubmitting(false);
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <PublicHeader />

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-start lg:py-12">
        {/* Left Trust & Provenance Summary */}
        <section className="rounded-[var(--radius-md)] border border-[var(--color-primary)] bg-[var(--color-primary)] p-7 text-[var(--color-text-inverse)] lg:col-span-5 lg:p-8">
          <div className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/15 px-3 py-1 text-xs font-medium text-[var(--color-accent)]">
            <Lock className="h-3.5 w-3.5" />
            Private Client Access
          </div>

          <h1 className="mt-5 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            Curated auctions governed by provenance and trust.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-inverse)]/80">
            Access your Voltage Bids account to place verified bids, manage
            consignments, and track escrowed settlements.
          </p>

          <div className="mt-7 space-y-5 border-t border-[var(--color-text-inverse)]/15 pt-6">
            {TRUST_PILLARS.map((item) => (
              <div key={item.title} className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                <div>
                  <h2 className="text-sm font-medium">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-inverse)]/70">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 rounded-[var(--radius-sm)] border border-[var(--color-text-inverse)]/15 bg-[var(--color-secondary)]/50 p-4 text-xs">
            <div className="flex items-center gap-2 font-medium text-[var(--color-accent)]">
              <ShieldCheck className="h-4 w-4" />
              KYC Verification Notice
            </div>
            <p className="mt-1.5 leading-relaxed text-[var(--color-text-inverse)]/75">
              New accounts start with{" "}
              <code className="rounded bg-[var(--color-secondary)] px-1.5 py-0.5 font-mono text-[var(--color-accent)]">
                NOT_SUBMITTED
              </code>{" "}
              KYC status and can submit identity documents immediately from the
              dashboard.
            </p>
          </div>
        </section>

        {/* Right Auth Card */}
        <Card className="p-6 sm:p-8 lg:col-span-7">
          {existingUser && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-4 py-3 text-sm text-[var(--color-success)]">
              <span>
                Signed in as{" "}
                <strong>
                  {existingUser.legal_first_name} (@{existingUser.username})
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <Link
                  href={existingUser.role === "ADMIN" ? "/admin" : "/dashboard"}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-success)] px-3 py-1 text-xs font-medium text-[var(--color-text-inverse)]"
                >
                  {existingUser.role === "ADMIN" ? "Open Admin Console" : "Open Dashboard"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleSignOutExisting}
                  disabled={submitting}
                >
                  Sign Out
                </Button>
              </div>
            </div>
          )}

          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`min-h-[38px] rounded-[var(--radius-sm)] text-sm font-medium transition-colors ${
                mode === "login"
                  ? "bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`min-h-[38px] rounded-[var(--radius-sm)] text-sm font-medium transition-colors ${
                mode === "register"
                  ? "bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
              }`}
            >
              Create Account
            </button>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-4 py-3 text-sm text-[var(--color-error)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                  Sign in to your account
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  Enter your registered email address or username.
                </p>
              </div>

              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                >
                  Email or Username
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="aarav@example.com or aarav_mehta"
                  className={INPUT_CLASS}
                />
                {fieldErrors.identifier && (
                  <p className="mt-1.5 text-xs text-[var(--color-error)]">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[var(--color-text)]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Show
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={INPUT_CLASS}
                />
                {fieldErrors.password && (
                  <p className="mt-1.5 text-xs text-[var(--color-error)]">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Sign In
              </Button>

              <p className="text-center text-sm text-[var(--color-text-secondary)]">
                New to Voltage Bids?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                  Create your member account
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  Register once to participate in auctions as both buyer and
                  seller.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-first-name"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Legal First Name *
                  </label>
                  <input
                    id="reg-first-name"
                    type="text"
                    autoComplete="given-name"
                    value={legalFirstName}
                    onChange={(e) => setLegalFirstName(e.target.value)}
                    placeholder="Bhargav"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.legal_first_name && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.legal_first_name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-last-name"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Legal Last Name
                  </label>
                  <input
                    id="reg-last-name"
                    type="text"
                    autoComplete="family-name"
                    value={legalLastName}
                    onChange={(e) => setLegalLastName(e.target.value)}
                    placeholder="Patel (optional)"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.legal_last_name && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.legal_last_name}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-username"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Username *
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="bhargav_01"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.username && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.username}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-mobile"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Mobile Number *
                  </label>
                  <input
                    id="reg-mobile"
                    type="tel"
                    autoComplete="tel"
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    placeholder="9898587979"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.mobile_no && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.mobile_no}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-dob"
                    className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    max={todayIso}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.date_of_birth && (
                    <p className="mt-1 text-xs text-[var(--color-error)]">
                      {fieldErrors.date_of_birth}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-[var(--color-text)]"
                  >
                    Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Show
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={INPUT_CLASS}
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-[var(--color-error)]">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Create Account
              </Button>

              <p className="text-center text-sm text-[var(--color-text-secondary)]">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
