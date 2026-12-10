import { describe, expect, it } from "vitest";
import { findPublicSecrets } from "@/lib/suite-kit/envGuard";

// Built at runtime so no secret-shaped literal sits in the repo for scanners to flag.
const fake = (prefix: string) => prefix + "x".repeat(36);

describe("findPublicSecrets", () => {
  it("flags secret-shaped values in NEXT_PUBLIC_ vars", () => {
    const problems = findPublicSecrets({
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fake("sbp_"),
      NEXT_PUBLIC_A: fake("sb_secret_"),
      NEXT_PUBLIC_B: fake("ghp_"),
      NEXT_PUBLIC_C: "-----BEGIN RSA PRIVATE KEY-----\nabc",
    });
    expect(problems).toHaveLength(4);
    expect(problems[0]).toBe("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY looks like a Supabase personal access token");
    expect(problems.join()).not.toContain("xxxx"); // never echoes the value
  });

  it("flags tokens pasted with a prefix such as Bearer, token= or KEY_", () => {
    expect(
      findPublicSecrets({
        NEXT_PUBLIC_A: `Bearer ${fake("ghp_")}`,
        NEXT_PUBLIC_B: `token=${fake("sbp_")}`,
        NEXT_PUBLIC_C: `KEY_${fake("ghp_")}`,
      }),
    ).toEqual([
      "NEXT_PUBLIC_A looks like a GitHub token",
      "NEXT_PUBLIC_B looks like a Supabase personal access token",
      "NEXT_PUBLIC_C looks like a GitHub token",
    ]);
  });

  it("decodes a JWT payload, so a service_role key is caught whatever its field order", () => {
    const b64url = (s: string) => Buffer.from(s).toString("base64url");
    const jwt = (payload: object) =>
      [b64url('{"alg":"HS256","typ":"JWT"}'), b64url(JSON.stringify(payload)), "x".repeat(43)].join(".");
    expect(
      findPublicSecrets({
        NEXT_PUBLIC_A: jwt({ role: "service_role", iss: "supabase" }),
        NEXT_PUBLIC_B: `KEY_${jwt({ role: "service_role" })}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt({ role: "anon", iss: "supabase" }),
        NEXT_PUBLIC_BAD: `${b64url('{"alg":"HS256"}')}.!!!.sig`,
      }),
    ).toEqual([
      "NEXT_PUBLIC_A looks like a Supabase service_role JWT",
      "NEXT_PUBLIC_B looks like a Supabase service_role JWT",
    ]);
  });

  it("allows real public keys and ignores server-only vars", () => {
    expect(
      findPublicSecrets({
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fake("sb_publishable_"),
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        SUPABASE_SECRET_KEY: fake("sb_secret_"),
        GITHUB_APP_PRIVATE_KEY: "-----BEGIN RSA PRIVATE KEY-----",
      }),
    ).toEqual([]);
  });
});
