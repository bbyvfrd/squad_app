import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AccountAdmin, AuthProvider, AuthUser, SignUpMeta } from "./types";
import type { Connection } from "./connection";
import { AuthError, mapSupabaseError } from "./errors";

// One instance serves one request: its session lives in memory and is never renewed.
export const createServerSideClient = (url: string, { key, headers }: Connection) =>
  createClient(url, key, {
    global: { headers },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

export class SupabaseAuthProvider implements AuthProvider {
  constructor(private readonly sb: SupabaseClient) {}

  static fromConfig(url: string, connection: Connection): SupabaseAuthProvider {
    return new SupabaseAuthProvider(createServerSideClient(url, connection));
  }

  async signUp(email: string, password: string, meta: SignUpMeta): Promise<AuthUser> {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      // Feeds private.handle_new_user(); display_name is nullable (design spec §3).
      options: { data: { full_name: meta.fullName, display_name: meta.displayName ?? null } },
    });
    if (error || !data.user) throw mapSupabaseError(error);
    return { id: data.user.id, email: data.user.email ?? email };
  }

  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      throw mapSupabaseError(error);
    }
    return {
      user: { id: data.user.id, email: data.user.email ?? email },
      token: data.session.access_token,
    };
  }

  // LOCAL verification: getClaims(token) checks the signature against cached JWKS
  // (no network). Three result states + a possible throw on a malformed token;
  // a present-but-invalid Bearer must resolve to null (design spec §1, §9).
  async verify(token: string): Promise<AuthUser | null> {
    try {
      const { data, error } = await this.sb.auth.getClaims(token);
      if (error || !data?.claims?.sub) return null;
      return { id: data.claims.sub, email: data.claims.email ?? "" };
    } catch {
      return null;
    }
  }

  // Single-device sign-out (design spec §3). Bearer-issued sessions are stateless;
  // this clears the local session held by this client instance.
  async signOut(_token: string): Promise<void> {
    const { error } = await this.sb.auth.signOut({ scope: "local" });
    if (error) throw mapSupabaseError(error);
  }

  async sendPasswordReset(email: string): Promise<void> {
    const { error } = await this.sb.auth.resetPasswordForEmail(email);
    if (error) throw mapSupabaseError(error);
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) throw mapSupabaseError(error);
  }

  async sendEmailChange(email: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ email });
    if (error) throw mapSupabaseError(error);
  }

  async confirmEmail(email: string, code: string): Promise<AuthUser> {
    const { data, error } = await this.sb.auth.verifyOtp({
      email,
      token: code,
      type: "email_change",
    });
    if (error) throw mapSupabaseError(error);
    // No user and no error: the project still wants a code from the old address too
    // (double_confirm_changes), so nothing has changed.
    if (!data.user) throw new AuthError("AUTH_ERROR", 400);
    return { id: data.user.id, email: data.user.email ?? email };
  }
}

export class SupabaseAccountAdmin implements AccountAdmin {
  constructor(private readonly sb: SupabaseClient) {}

  static fromConfig(url: string, serviceRoleKey: string): SupabaseAccountAdmin {
    return new SupabaseAccountAdmin(
      createServerSideClient(url, { key: serviceRoleKey, headers: {} }),
    );
  }

  async closeAccount(id: string): Promise<void> {
    // `true`: a soft delete. A real one would take the profile with it, and every game,
    // spot and report tied to that.
    const { error } = await this.sb.auth.admin.deleteUser(id, true);
    if (error) throw mapSupabaseError(error);
  }
}
