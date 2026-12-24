"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuField } from "@/components/auth/auth-field";
import { AuButton } from "@/components/auth/auth-button";
import { AuthScreen } from "@/components/auth/auth-screen";
import { BackButton } from "@/components/auth/back-button";
import { PasswordField } from "@/components/auth/password-field";
import { RememberToggle } from "@/components/auth/remember-toggle";
import { AuthClientError, authClient } from "@/lib/auth/client";
import { afterSignIn, withNext } from "@/lib/auth/routing";
import { readNext, useNext } from "@/lib/auth/use-next";

// Sign in (artboard 09 Email). Ports `B_LogIn`: back button, title, sub, then the email
// form, which calls `authClient` and goes to the account's own side. The phone-frame wrapper is dropped;
// the `(auth)` layout owns the centered mobile column. The design's phone tab (artboard
// 10) and Google/Apple row are left out until they have a backend: MethodTabs, PhoneField
// and SocialRow wait in components/auth.

// From the prototype's `titleStyle()` (base size 34, used as-is on this screen).
const titleStyle: CSSProperties = {
  margin: 0,
  fontFamily: "var(--font-sans)",
  fontWeight: 800,
  fontSize: 34,
  lineHeight: 1.04,
  letterSpacing: "-0.02em",
  color: "var(--steel-700)",
};

const subStyle: CSSProperties = {
  margin: "0 0 22px",
  fontFamily: "var(--font-body)",
  fontSize: 15,
  color: "var(--steel-500)",
};

// Generic on the credential path: never reveal whether the email exists (§3).
const SIGNIN_ERRORS: Record<string, string> = {
  INVALID_CREDENTIALS: "That email or password doesn't match our records.",
  INVALID_INPUT: "Check your details and try again.",
  RATE_LIMITED: "Too many attempts. Wait a moment and try again.",
};

export default function SignInPage() {
  const router = useRouter();
  const next = useNext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const user = await authClient.signIn({ email, password, remember });
      router.push(afterSignIn(user.accountType, readNext()));
    } catch (e) {
      const code = e instanceof AuthClientError ? e.code : "UNEXPECTED";
      setError(SIGNIN_ERRORS[code] ?? "Something went wrong. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen padding="64px 26px 30px">
      <BackButton onClick={() => router.push("/welcome")} />

      <h1 style={{ ...titleStyle, marginTop: 26, marginBottom: 6 }}>Welcome back</h1>
      <p style={subStyle}>Sign in with your email.</p>

      <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
        <AuField
          label="Email"
          icon="mail"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@email.com"
          autoComplete="email"
        />
        <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginTop: 18,
        }}
      >
        <RememberToggle checked={remember} onChange={setRemember} labelledBy="remember-label" />
        <span
          id="remember-label"
          style={{ fontFamily: "var(--font-body)", fontSize: 13, color: "var(--steel-500)" }}
        >
          Stay signed in
        </span>
        <Link
          className="au-link"
          href={withNext("/forgot", next)}
          style={{ fontSize: 13, marginLeft: "auto" }}
        >
          Forgot password?
        </Link>
      </div>

      <div style={{ flex: 1, minHeight: 24 }} />

      {error && (
        <p
          role="alert"
          style={{
            margin: "0 0 12px",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            color: "var(--error-text)",
          }}
        >
          {error}
        </p>
      )}

      <div style={{ marginBottom: 16 }}>
        <AuButton trailingArrow onClick={submit} disabled={submitting}>
          Log in
        </AuButton>
      </div>
      <div className="au-foot au-foot-light">
        New here?{" "}
        <Link className="au-link" href={withNext("/signup", next)}>
          Create account
        </Link>
      </div>
    </AuthScreen>
  );
}
