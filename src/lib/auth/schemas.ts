import { z } from "zod";

export const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // in bytes: bcrypt ignores the rest, so Supabase refuses it
// Not by length: a letter such as "ə" takes two bytes.
export const passwordTooLong = (password: string): boolean =>
  new TextEncoder().encode(password).length > PASSWORD_MAX;

// Request bodies for the cookie-auth mutation endpoints. The app guarantees the
// name (`fullName` required, trimmed) so the trigger's '' fallback never ships a
// nameless profile (§3). `displayName` is optional/nullable per the open vault
// question — treated as a nullable optional handle here.
export const personName = z.string().trim().min(1); // Profile changes it by the same rule

const newPassword = z
  .string()
  .min(PASSWORD_MIN)
  .refine((v) => !passwordTooLong(v));
const emailCode = z
  .string()
  .trim()
  .regex(/^\d{6}$/); // supabase/config.toml: otp_length

export const signupSchema = z.object({
  email: z.email(),
  password: newPassword,
  fullName: personName,
  displayName: z.string().trim().min(1).optional().nullable(),
});

export const signinSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
  remember: z.boolean().optional(),
});

// The three steps of a forgotten password. The last one also signs in.
export const forgotSchema = z.object({ email: z.email() });
export const resetCodeSchema = z.object({ email: z.email(), code: emailCode });
export const resetSchema = z.object({ password: newPassword });

// The account changes under /me. Each one that matters asks for the password again, so that
// a phone left unlocked is not enough to take the account.
export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword,
});
export const emailChangeSchema = z.object({ email: z.email(), password: z.string().min(1) });
export const emailConfirmSchema = z.object({ email: z.email(), code: emailCode });
export const accountDeletionSchema = z.object({ password: z.string().min(1) });

export type ResetCodeInput = z.infer<typeof resetCodeSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type SigninInput = z.infer<typeof signinSchema>;
