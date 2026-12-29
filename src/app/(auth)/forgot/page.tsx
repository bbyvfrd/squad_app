"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuField } from "@/components/auth/auth-field";
import { AuButton } from "@/components/auth/auth-button";
import { AuthScreen } from "@/components/auth/auth-screen";
import { BackButton } from "@/components/auth/back-button";
import {
  emailError,
  FormErrorAlert,
  formErrorOf,
  longPasswordError,
  type FormError,
} from "@/components/auth/form-error";
import { OtpInput } from "@/components/auth/otp-input";
import { PasswordField } from "@/components/auth/password-field";
import { useLeave } from "@/components/auth/use-leave";
import { AuthClientError, authClient } from "@/lib/auth/client";
import { afterSignIn, withNext } from "@/lib/auth/routing";
import { PASSWORD_MIN } from "@/lib/auth/schemas";
import { readNext, useNext } from "@/lib/auth/use-next";
import { renew } from "@/lib/notifications/device";

// Reset a forgotten password: the email, then the code it got, then a new password, which also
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

const linkButtonStyle: CSSProperties = {
  background: "none",
  border: "none",
  paddingInline: 0,
  fontSize: "inherit",
};

// Supabase sends one address an email a minute at most, and drops the ones between silently.
const RESEND_SECONDS = 65;

const ERRORS: Record<string, FormError> = {
  INVALID_CODE: {
    title: "That code did not work",
    message: "It is wrong or has expired. Check it, or send a new one.",
  },
  INVALID_INPUT: { title: "Check your details", message: "Then try again." },
  WEAK_PASSWORD: {
    title: "Choose another password",
    message: "This one is too easy to guess.",
    fields: ["password"],
  },
  RESET_EXPIRED: { title: "That took too long", message: "Send a new code to go on." },
  RATE_LIMITED: { title: "Too many attempts", message: "Try again in an hour." },
};

export default function ForgotPage() {
  const router = useRouter();
  const next = useNext();
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [wait, setWait] = useState(0); // seconds until another code can be sent
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [leaving, leave] = useLeave();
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

  const busy = sending || leaving;

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setError(null);
    setSending(true);
    try {
      await action();
    } catch (err) {
      setError(formErrorOf(err, ERRORS));
      if (err instanceof AuthClientError && err.code === "RESET_EXPIRED") setStep("email");
    } finally {
      setSending(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      await authClient.forgotPassword(email.trim());
      setCode("");
      setWait(RESEND_SECONDS);
      setStep("code");
    });

  const checkCode = () =>
    run(async () => {
      await authClient.checkResetCode({ email: email.trim(), code });
      setStep("password");
    });

  const savePassword = () => {
    const tooLong = longPasswordError(password);
    if (tooLong) return setError(tooLong);
    return run(async () => {
      const user = await authClient.resetPassword(password);
      await renew().catch(() => {}); // only this device still gets notifications
      leave(afterSignIn(user.accountType, readNext()));
    });
  };

  const goTo = (to: typeof step) => {
    setError(null);
    setStep(to);
  };

  const onSubmit = (submit: () => void) => (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const submitEmail = () => {
    const wrong = emailError(email.trim());
    if (wrong) setError(wrong);
    else sendCode();
  };

  const formStyle: CSSProperties = { display: "flex", flexDirection: "column", flex: 1 };

  if (step === "email") {
    return (
      <AuthScreen padding="64px 26px 30px">
        <BackButton onClick={() => router.push(withNext("/signin", next))} />
        <h1 ref={title} tabIndex={-1} style={{ ...titleStyle, outline: "none" }}>
          Reset your password
        </h1>
        <p style={subStyle}>Enter your email and we&apos;ll send you a code.</p>
        <form noValidate onSubmit={onSubmit(submitEmail)} style={formStyle}>
          <AuField
            label="Email"
            icon="mail"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@email.com"
            autoComplete="email"
            invalid={error?.fields?.includes("email")}
          />
          <div style={{ flex: 1, minHeight: 24 }} />
          <FormErrorAlert error={error} />
          <div style={{ marginBottom: 16 }}>
            <AuButton type="submit" busy={busy} trailingArrow={!busy} disabled={!email.trim()}>
              {busy ? "Sending" : "Send code"}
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

  if (step === "code") {
    return (
      <AuthScreen padding="64px 26px 30px">
        <BackButton onClick={() => goTo("email")} />
        <h1 ref={title} tabIndex={-1} style={{ ...titleStyle, outline: "none" }}>
          Enter the code
        </h1>
        <p style={subStyle}>
          If {email.trim()} has a SQUAD account, a six-digit code is on its way there. It works for
          one hour.
        </p>
        <form noValidate onSubmit={onSubmit(checkCode)} style={formStyle}>
          <OtpInput value={code} onChange={setCode} />
          <div className="au-resend" style={{ marginTop: 14 }}>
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
          <div style={{ flex: 1, minHeight: 24 }} />
          <FormErrorAlert error={error} />
          <div style={{ marginBottom: 16 }}>
            <AuButton type="submit" busy={busy} trailingArrow={!busy} disabled={code.length < 6}>
              {busy ? "Checking" : "Continue"}
            </AuButton>
          </div>
        </form>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen padding="64px 26px 30px">
      {/* not to the code, which is used up */}
      <BackButton onClick={() => goTo("email")} />
      <h1 ref={title} tabIndex={-1} style={{ ...titleStyle, outline: "none" }}>
        Choose a new password
      </h1>
      <p style={subStyle}>At least {PASSWORD_MIN} characters. Your other devices are signed out.</p>
      <form noValidate onSubmit={onSubmit(savePassword)} style={formStyle}>
        {/* tells a password manager whose password this is */}
        <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          invalid={error?.fields?.includes("password")}
        />
        <div style={{ flex: 1, minHeight: 24 }} />
        <FormErrorAlert error={error} />
        <div style={{ marginBottom: 16 }}>
          <AuButton
            type="submit"
            busy={busy}
            trailingArrow={!busy}
            disabled={password.length < PASSWORD_MIN}
          >
            {busy ? "Saving" : "Save password"}
          </AuButton>
        </div>
      </form>
    </AuthScreen>
  );
}
