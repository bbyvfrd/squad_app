export type AuthUser = {
  id: string;
  email: string;
};

// What the account is for: playing and organizing, or listing venues. Never both.
export type AccountType = "player" | "venue";

// The user a client gets back, so it can pick the right home without a second call.
export type SessionUser = AuthUser & { accountType: AccountType | null }; // null = undecided

export type SignUpMeta = {
  fullName: string;
  displayName?: string | null;
};

export interface AuthProvider {
  signUp(email: string, password: string, meta: SignUpMeta): Promise<AuthUser>;
  signIn(email: string, password: string): Promise<{ user: AuthUser; token: string }>;
  // verify === getClaims(token): LOCAL JWKS verification, no network. A server-side
  // revocation is not seen until the short-lived access token expires (design spec §9).
  verify(token: string): Promise<AuthUser | null>;
  signOut(token: string): Promise<void>;

  // Emails a six-digit code. Says nothing when no account has the address.
  sendPasswordReset(email: string): Promise<void>;

  // These two act for the user that THIS instance signed in, so call signIn on it first.
  // Changing the password ends every other session of the account.
  updatePassword(password: string): Promise<void>;
  // Emails a code to the new address. Nothing changes until confirmEmail gets it.
  sendEmailChange(email: string): Promise<void>;
  confirmEmail(email: string, code: string): Promise<AuthUser>;
}

// What the app may do to an account without its owner's session. Server only.
export interface AccountAdmin {
  // Ends the account for good: its sessions, email, password and details go, and the email
  // can sign up again. The bare row stays, because the profile is tied to it. Safe to repeat.
  closeAccount(id: string): Promise<void>;
}
