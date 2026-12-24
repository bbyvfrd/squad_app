import { AuthError } from "./errors";
import type { AuthProvider, AuthUser, SignUpMeta } from "./types";

export class InMemoryAuthProvider implements AuthProvider {
  private users = new Map<string, { user: AuthUser; password: string; meta: SignUpMeta }>();
  private tokens = new Map<string, string>(); // token -> userId
  private seq = 0;
  private signedIn: string | null = null; // the email this instance signed in
  readonly codes = new Map<string, { code: string; from: string }>(); // email -> what it got

  async signUp(email: string, password: string, meta: SignUpMeta): Promise<AuthUser> {
    const id = `user_${++this.seq}`;
    const user: AuthUser = { id, email };
    this.users.set(email, { user, password, meta });
    return user;
  }

  async signIn(email: string, password: string) {
    const record = this.users.get(email);
    if (!record || record.password !== password) {
      throw new Error("Invalid credentials");
    }
    const token = `token_${record.user.id}_${++this.seq}`;
    this.tokens.set(token, record.user.id);
    this.signedIn = email;
    return { user: record.user, token };
  }

  async verify(token: string): Promise<AuthUser | null> {
    const userId = this.tokens.get(token);
    if (!userId) return null;
    for (const { user } of this.users.values()) {
      if (user.id === userId) return user;
    }
    return null;
  }

  async signOut(token: string): Promise<void> {
    this.tokens.delete(token);
    this.signedIn = null;
  }

  async sendPasswordReset(email: string): Promise<void> {
    if (this.users.has(email)) this.sendCode(email, email);
  }

  async updatePassword(password: string): Promise<void> {
    this.current().password = password;
  }

  async sendEmailChange(email: string): Promise<void> {
    if (this.users.has(email)) throw new AuthError("EMAIL_TAKEN", 409);
    this.sendCode(email, this.current().user.email);
  }

  async confirmEmail(email: string, code: string): Promise<AuthUser> {
    const sent = this.codes.get(email);
    const record = sent && this.users.get(sent.from);
    if (!record || sent.code !== code) throw new AuthError("INVALID_CODE", 400);
    this.codes.delete(email);
    this.users.delete(sent.from);
    record.user = { ...record.user, email };
    this.users.set(email, record);
    return record.user;
  }

  private sendCode(to: string, from: string) {
    this.codes.set(to, { code: String(++this.seq).padStart(6, "0"), from });
  }

  private current() {
    const record = this.signedIn && this.users.get(this.signedIn);
    if (!record) throw new AuthError("AUTH_ERROR", 400);
    return record;
  }
}
