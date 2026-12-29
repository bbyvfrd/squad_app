import { describe, it, expect } from "vitest";
import { PERSON_NAME_MAX, personName, signupSchema, signinSchema } from "./schemas";

describe("personName", () => {
  const ok = (name: string) => personName.safeParse(name).success;
  it.each(["Ada", "Əli Hüseynov", "Мария-Анна О'Нил", "علی‌رضا", "李小龙", "Leyla 🎾", "Q."])(
    "takes %s",
    (name) => expect(ok(name)).toBe(true),
  );
  it("has a longest length", () => {
    expect(ok("a".repeat(PERSON_NAME_MAX))).toBe(true);
    expect(ok("a".repeat(PERSON_NAME_MAX + 1))).toBe(false);
  });
  it.each([
    ["what Postgres can't store", "Le\u0000yla"],
    ["a line break", "Leyla\nSQUAD"],
    ["a Unicode line break", "Leyla\u2028SQUAD"],
    ["a turned direction", "Leyla\u202Egnp"],
    ["an isolated direction", "Leyla\u2066SQUAD\u2069"],
    ["nothing to see", "\u200B\u200D"],
  ])("refuses %s", (_, name) => expect(ok(name)).toBe(false));
});

describe("signupSchema", () => {
  it("accepts a valid email-branch signup body", () => {
    const parsed = signupSchema.parse({
      email: "a@example.com",
      password: "longenough",
      fullName: "Ada Lovelace",
      displayName: null,
    });
    expect(parsed.email).toBe("a@example.com");
    expect(parsed.fullName).toBe("Ada Lovelace");
    expect(parsed.displayName).toBeNull();
  });

  it("trims fullName and treats displayName as optional", () => {
    const parsed = signupSchema.parse({
      email: "a@example.com",
      password: "longenough",
      fullName: "  Ada  ",
    });
    expect(parsed.fullName).toBe("Ada");
    expect(parsed.displayName).toBeUndefined();
  });

  it("rejects a password shorter than 8 chars", () => {
    expect(() =>
      signupSchema.parse({
        email: "a@example.com",
        password: "short",
        fullName: "Ada",
      }),
    ).toThrow();
  });

  it("rejects a password longer than a password can be, as every other form does", () => {
    const body = { email: "a@example.com", fullName: "Ada" };
    expect(signupSchema.safeParse({ ...body, password: "a".repeat(72) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...body, password: "a".repeat(73) }).success).toBe(false);
  });

  it("rejects a blank (whitespace-only) fullName", () => {
    expect(() =>
      signupSchema.parse({
        email: "a@example.com",
        password: "longenough",
        fullName: "   ",
      }),
    ).toThrow();
  });

  it("rejects a malformed email", () => {
    expect(() =>
      signupSchema.parse({ email: "not-an-email", password: "longenough", fullName: "Ada" }),
    ).toThrow();
  });

  it("counts the longest password in bytes, as Supabase does", () => {
    const takes = (password: string) =>
      signupSchema.safeParse({ email: "a@example.com", password, fullName: "Ada" }).success;
    expect(takes("a".repeat(72))).toBe(true);
    expect(takes("a".repeat(73))).toBe(false);
    expect(takes("ə".repeat(36))).toBe(true);
    expect(takes("ə".repeat(37))).toBe(false);
  });
});

describe("signinSchema", () => {
  it("accepts a valid signin body with remember", () => {
    const parsed = signinSchema.parse({
      email: "a@example.com",
      password: "longenough",
      remember: true,
    });
    expect(parsed.remember).toBe(true);
  });

  it("treats remember as optional", () => {
    const parsed = signinSchema.parse({ email: "a@example.com", password: "longenough" });
    expect(parsed.remember).toBeUndefined();
  });

  it("rejects a malformed email", () => {
    expect(() => signinSchema.parse({ email: "nope", password: "longenough" })).toThrow();
  });
});
