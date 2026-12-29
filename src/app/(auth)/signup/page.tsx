"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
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
import { PasswordField } from "@/components/auth/password-field";
import { useHydrated } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth/client";
import { intentPath, withNext } from "@/lib/auth/routing";
import { PASSWORD_MIN, PERSON_NAME_MAX } from "@/lib/auth/schemas";
import { readNext, useNext } from "@/lib/auth/use-next";

// Sign up (artboard 05 Email). Ports `B_SignUp`: header (back + 2-dot pager, step 1 of
// 2), title, sub, then the email form, which calls `authClient` and goes to /intent.
// The phone-frame wrapper is dropped; the `(auth)` layout owns the centered mobile
// column. The design's phone tab (artboard 06) and Google/Apple row are left out until
// they have a backend: MethodTabs, PhoneField and SocialRow wait in components/auth.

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
  margin: "0 0 20px",
  fontFamily: "var(--font-body)",
  fontSize: 15,
  color: "var(--steel-500)",
};

// Non-leaky messages keyed on our error envelope `code` (§3).
const NO_NAME: FormError = {
  title: "Enter your full name",
  message: "The name field is empty.",
  fields: ["name"],
};
const SHORT_PASSWORD: FormError = {
  title: "Choose a longer password",
  message: `It needs at least ${PASSWORD_MIN} characters.`,
  fields: ["password"],
};
const SIGNUP_ERRORS: Record<string, FormError> = {
  EMAIL_TAKEN: {
    title: "You already have an account",
    message: "This email is already registered. Log in, or use another email.",
    fields: ["email"],
  },
  WEAK_PASSWORD: {
    title: "Choose another password",
    message: "This one is too easy to guess.",
    fields: ["password"],
  },
  INVALID_INPUT: {
    title: "Check your details",
    message: "Your email or password can't be used. Check them and try again.",
    fields: ["email", "password"],
  },
  RATE_LIMITED: { title: "Too many attempts", message: "Wait a few minutes and try again." },
};

export default function SignUpPage() {
  const router = useRouter();
  const next = useNext();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const ready = useHydrated(); // sent any earlier, the form would only reload the page

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const name = fullName.trim();
    const address = email.trim(); // a phone's keyboard adds a space after it
    const missing =
      (name ? null : NO_NAME) ??
      emailError(address) ??
      (password.length < PASSWORD_MIN ? SHORT_PASSWORD : null) ??
      longPasswordError(password);
    setError(missing);
    if (missing) return;
    setSubmitting(true);
    try {
      await authClient.signUp({ email: address, password, fullName: name, displayName: null });
      // Brief success affirmation so it's clear the account was created before
      // we flow into the personalization step (the session is already set).
      setSuccess(true);
      setTimeout(() => router.push(intentPath(readNext())), 600);
    } catch (err) {
      setError(formErrorOf(err, SIGNUP_ERRORS));
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen padding="64px 26px 30px">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 26,
        }}
      >
        {/* to the introduction's last step, which leads here */}
        <BackButton onClick={() => router.push(`/welcome${window.location.search}#account`)} />
        <div className="au-pager au-pager-light" aria-hidden="true">
          <i className="on" />
          <i />
        </div>
      </div>

      <h1 style={{ ...titleStyle, marginBottom: 6 }}>Create your account</h1>
      <p style={subStyle}>Join games in Baku in under a minute.</p>

      <form noValidate onSubmit={submit} style={{ display: "contents" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
          <AuField
            label="Full name"
            icon="person"
            value={fullName}
            onChange={setFullName}
            maxLength={PERSON_NAME_MAX}
            autoComplete="name"
            invalid={error?.fields?.includes("name")}
          />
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
            autoComplete="new-password"
            invalid={error?.fields?.includes("password")}
            hint={`At least ${PASSWORD_MIN} characters`}
          />
        </div>

        <div style={{ flex: 1, minHeight: 16 }} />

        <FormErrorAlert error={error} />
        <div style={{ marginBottom: 16 }}>
          <AuButton type="submit" disabled={!ready} busy={submitting} trailingArrow={!submitting}>
            {success ? (
              <span className="au-success-in">
                <Icon name="check" size={20} /> Account created
              </span>
            ) : submitting ? (
              "Creating account"
            ) : (
              "Create account"
            )}
          </AuButton>
        </div>
      </form>
      <div className="au-foot au-foot-light">
        Already have an account?{" "}
        <Link className="au-link" href={withNext("/signin", next)}>
          Log in
        </Link>
      </div>
    </AuthScreen>
  );
}
