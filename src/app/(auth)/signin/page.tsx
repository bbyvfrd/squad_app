"use client";

import { useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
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
  type FormError,
} from "@/components/auth/form-error";
import { PasswordField } from "@/components/auth/password-field";
import { RememberToggle } from "@/components/auth/remember-toggle";
import { useLeave } from "@/components/auth/use-leave";
import { useHydrated } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth/client";
import { afterSignIn, withNext } from "@/lib/auth/routing";
import { readNext, useNext } from "@/lib/auth/use-next";
import { renew } from "@/lib/notifications/device";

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
const NO_MATCH: FormError = {
  title: "Wrong email or password",
  message: "Check both and try again. If you forgot your password, you can reset it.",
  fields: ["email", "password"],
};
const SIGNIN_ERRORS: Record<string, FormError> = {
  INVALID_CREDENTIALS: NO_MATCH,
  INVALID_INPUT: NO_MATCH, // such as a password shorter than any account can have
  RATE_LIMITED: { title: "Too many attempts", message: "Wait a few minutes and try again." },
};
const NO_PASSWORD: FormError = {
  title: "Enter your password",
  message: "The password field is empty.",
  fields: ["password"],
};

const BROWSER_ENTER_MS = 500;

export default function SignInPage() {
  const router = useRouter();
  const next = useNext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const ready = useHydrated(); // sent any earlier, the form would only reload the page
  const [leaving, leave] = useLeave();
  const busy = submitting || leaving;

  // Chrome on Android presses Enter itself, right after someone picks a saved password. Whether
  // to log in is theirs to say, so an Enter that close to a field being filled in is ignored. A
  // tap never is: Enter's own click on the button has no `detail`.
  const filledAt = useRef(-Infinity);
  const onInput = (e: FormEvent) => {
    if (!(e.nativeEvent as InputEvent).inputType) filledAt.current = performance.now(); // not typed
  };
  const onClick = (e: MouseEvent) => {
    if (e.detail > 0) filledAt.current = -Infinity;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || performance.now() - filledAt.current < BROWSER_ENTER_MS) return;
    const address = email.trim(); // a phone's keyboard adds a space after it
    const missing = emailError(address) ?? (password ? null : NO_PASSWORD);
    setError(missing);
    if (missing) return;
    setSubmitting(true);
    try {
      const user = await authClient.signIn({ email: address, password, remember });
      await renew().catch(() => {}); // from now on this device gets theirs, not someone else's
      leave(afterSignIn(user.accountType, readNext()));
    } catch (err) {
      setError(formErrorOf(err, SIGNIN_ERRORS));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen padding="64px 26px 30px">
      <BackButton onClick={() => router.push(withNext("/welcome", next))} />

      <h1 style={{ ...titleStyle, marginTop: 26, marginBottom: 6 }}>Welcome back</h1>
      <p style={subStyle}>Sign in with your email.</p>

      <form
        noValidate
        onInput={onInput}
        onClick={onClick}
        onSubmit={submit}
        style={{ display: "contents" }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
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
          <PasswordField
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            invalid={error?.fields?.includes("password")}
          />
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

        <FormErrorAlert error={error} />
        <div style={{ marginBottom: 16 }}>
          <AuButton type="submit" disabled={!ready} busy={busy} trailingArrow={!busy}>
            {busy ? "Logging in" : "Log in"}
          </AuButton>
        </div>
      </form>
      <div className="au-foot au-foot-light">
        New here?{" "}
        <Link className="au-link" href={withNext("/signup", next)}>
          Create account
        </Link>
      </div>
    </AuthScreen>
  );
}
