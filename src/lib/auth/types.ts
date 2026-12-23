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
}
