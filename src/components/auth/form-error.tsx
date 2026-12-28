import { Alert } from "@/components/ui/alert";
import { AuthClientError } from "@/lib/auth/client";
import { passwordTooLong } from "@/lib/auth/schemas";

// Why an auth form did not go through: what is wrong, then what to do about it. The fields it
// names get a red border.
export type FormError = {
  title: string;
  message: string;
  fields?: readonly ("name" | "email" | "password")[];
};

export function FormErrorAlert({ error }: { error: FormError | null }) {
  if (!error) return null;
  return (
    <Alert variant="error" title={error.title} className="au-alert">
      {error.message}
    </Alert>
  );
}

// The screens name the errors of their own form, by the code in our error envelope.
export function formErrorOf(err: unknown, own: Record<string, FormError>): FormError {
  if (!(err instanceof AuthClientError)) {
    return { title: "No connection", message: "Check your internet and try again." };
  }
  return (
    own[err.code] ?? {
      title: "Something went wrong",
      message: "It is not your fault. Try again in a moment.",
    }
  );
}

// Only for what is surely not an email. The server decides about the rest.
export function emailError(email: string): FormError | null {
  if (!email) {
    return { title: "Enter your email", message: "The email field is empty.", fields: ["email"] };
  }
  if (/^\S+@\S+\.\S+$/.test(email)) return null;
  return {
    title: "Check your email",
    message: "It should look like you@email.com.",
    fields: ["email"],
  };
}

export function longPasswordError(password: string): FormError | null {
  if (!passwordTooLong(password)) return null;
  return {
    title: "Choose a shorter password",
    message: "This one is too long.",
    fields: ["password"],
  };
}
