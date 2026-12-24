"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuField } from "@/components/auth/auth-field";
import { AuButton } from "@/components/auth/auth-button";
import { AuthScreen } from "@/components/auth/auth-screen";
import { BackButton } from "@/components/auth/back-button";
import { OtpInput } from "@/components/auth/otp-input";
import { PasswordField } from "@/components/auth/password-field";
import { AuthClientError, authClient } from "@/lib/auth/client";
import { afterSignIn, withNext } from "@/lib/auth/routing";
import { PASSWORD_MIN } from "@/lib/auth/schemas";
import { readNext, useNext } from "@/lib/auth/use-next";

// Reset a forgotten password: the email, then the code it got and a new password, which also
// signs in. Not drawn as such: the parts are those of /signin and of the code screen
// (artboard 07). It never says whether an account has the email.

const titleStyle: CSSProperties = {
  margin: "26px 0 6px",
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
  lineHeight: 1.45,
  color: "var(--steel-500)",
  overflowWrap: "anywhere", // a long email
};

const errorStyle: CSSProperties = {
  margin: "0 0 12px",
  fontFamily: "var(--font-body)",
  fontSize: 13,
  color: "var(--error-text)",
};

const linkButtonStyle: CSSProperties = {
  background: "none",
  border: "none",
  paddingInline: 0,
  fontSize: "inherit",
};

// Supabase sends one address an email a minute at most, and drops the ones between silently.
const RESEND_SECONDS = 65;

const ERRORS: Record<string, string> = {
  INVALID_CODE: "That code is wrong or has expired. Check it, or send a new one.",
  INVALID_INPUT: "Check your details and try again.",
  WEAK_PASSWORD: "That password is too easy to guess. Send a new code and pick another.",
  RATE_LIMITED: "Too many attempts. Try again in an hour.",
};
const messageOf = (err: unknown) =>
  (err instanceof AuthClientError && ERRORS[err.code]) || "Something went wrong. Try again.";

export default function ForgotPage() {
  const router = useRouter();
  const next = useNext();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [wait, setWait] = useState(0); // seconds until another code can be sent
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // the button that had the focus is gone with its step
  const firstStep = useRef(step);
  useEffect(() => {
    if (firstStep.current !== step) title.current?.focus();
    firstStep.current = step;
  }, [step]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      await authClient.forgotPassword(email.trim());
      setCode("");
      setWait(RESEND_SECONDS);
      setStep("code");
    });

  const savePassword = () =>
    run(async () => {
      const user = await authClient.resetPassword({ email: email.trim(), code, password });
      router.push(afterSignIn(user.accountType, readNext()));
    });

  const onSubmit = (submit: () => void) => (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const alert = error && (
    <p role="alert" style={errorStyle}>
      {error}
    </p>
  );
  const formStyle: CSSProperties = { display: "flex", flexDirection: "column", flex: 1 };

  if (step === "email") {
    return (
      <AuthScreen padding="64px 26px 30px">
        <BackButton onClick={() => router.push(withNext("/signin", next))} />
        <h1 ref={title} tabIndex={-1} style={{ ...titleStyle, outline: "none" }}>
          Reset your password
        </h1>
        <p style={subStyle}>Enter your email and we&apos;ll send you a code.</p>
        <form noValidate onSubmit={onSubmit(sendCode)} style={formStyle}>
          <AuField
            label="Email"
            icon="mail"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@email.com"
            autoComplete="email"
          />
          <div style={{ flex: 1, minHeight: 24 }} />
          {alert}
          <div style={{ marginBottom: 16 }}>
            <AuButton type="submit" trailingArrow disabled={busy || !email.trim()}>
              Send code
            </AuButton>
          </div>
        </form>
        <div className="au-foot au-foot-light">
          Remembered it?{" "}
          <Link className="au-link" href={withNext("/signin", next)}>
            Log in
          </Link>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen padding="64px 26px 30px">
      <BackButton onClick={() => setStep("email")} />
      <h1 ref={title} tabIndex={-1} style={{ ...titleStyle, outline: "none" }}>
        Enter the code
      </h1>
      <p style={subStyle}>
        If {email.trim()} has a SQUAD account, a six-digit code is on its way there. It works for
        one hour.
      </p>
      <form noValidate onSubmit={onSubmit(savePassword)} style={formStyle}>
        {/* tells a password manager whose password this is */}
        <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
        <OtpInput value={code} onChange={setCode} />
        <div className="au-resend" style={{ margin: "14px 0 24px" }}>
          {wait > 0 ? (
            `Send a new code in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`
          ) : (
            <button
              type="button"
              className="au-link"
              style={linkButtonStyle}
              disabled={busy}
              onClick={sendCode}
            >
              Send a new code
            </button>
          )}
        </div>
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
        />
        <p style={{ ...subStyle, fontSize: 13, margin: "9px 0 0" }}>
          At least {PASSWORD_MIN} characters. Your other devices are signed out.
        </p>
        <div style={{ flex: 1, minHeight: 24 }} />
        {alert}
        <div style={{ marginBottom: 16 }}>
          <AuButton
            type="submit"
            trailingArrow
            disabled={busy || code.length < 6 || password.length < PASSWORD_MIN}
          >
            Save password
          </AuButton>
        </div>
      </form>
    </AuthScreen>
  );
}
