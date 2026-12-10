// Vendored from axxess-triaxis/axxess-suite ts/src/envGuard.ts at v0.6.3 (2cf93914a46683af31ba19d2cf5e633f59adee63).
// Upstream sha256: 06ab9f55a31c45c4eb049cc9e4006ca354985f552fd313c19cf1b11ab9686cc2
// Do not edit: change the kit, then run `node scripts/sync-suite-kit.mjs`.
/**
 * Anything named NEXT_PUBLIC_* is inlined into the browser bundle. Refuse to build when one of
 * them holds a secret-shaped value, so a mis-pasted key can never ship.
 *
 * Lifted from PORT4LLEO (src/lib/env-guard.ts, used in next.config.ts). Use in a product's
 * next.config.ts:
 *
 *   const leaks = findPublicSecrets(process.env);
 *   if (leaks.length) throw new Error(`Refusing to build: ${leaks.join("; ")}`);
 *
 * Messages name the variable and the kind of secret, never the value.
 *
 * Token prefixes match anywhere in the value, not only at its start, so a value pasted with a
 * prefix (`Bearer ghp_...`, `token=sbp_...`, `KEY_ghp_...`) is still caught. The prefix may follow
 * anything but a letter or digit, so an underscore-joined paste counts too. That fails closed: a
 * public value such as `release_ghp_<36+ letters or digits>` is refused as well, but the build
 * error names the variable and the fix is a rename, while a missed token ships to every browser.
 * The minimum body lengths keep ordinary words (`github_patterns`) from matching.
 */
const TOKEN = (prefix: string, body: string) => new RegExp(String.raw`(?<![A-Za-z0-9])` + prefix + body);

const SECRET_SHAPES: [(value: string) => boolean, string][] = [
  [matches(TOKEN("sbp_", "[A-Za-z0-9]{20,}")), "a Supabase personal access token"],
  [matches(TOKEN("sb_secret_", "[A-Za-z0-9_-]{16,}")), "a Supabase secret key"],
  [hasServiceRoleJwt, "a Supabase service_role JWT"],
  [
    (v) => TOKEN("gh[pousr]_", "[A-Za-z0-9]{36,}").test(v) || TOKEN("github_pat_", "[A-Za-z0-9_]{22,}").test(v),
    "a GitHub token",
  ],
  [matches(/-----BEGIN [A-Z ]*PRIVATE KEY-----/), "a private key"],
];

function matches(re: RegExp): (value: string) => boolean {
  return (value) => re.test(value);
}

// A JWT is header.payload.signature, each base64url, and its header encodes `{"`, so it contains
// `eyJ`. Runs of base64url characters and dots are split on the dots, and every segment that
// follows an `eyJ` segment and is itself followed by a dot is decoded as a payload. That finds a
// JWT joined to anything (`KEY_eyJ...`) and one that overlaps a decoy (`eyJ.x.<real JWT>`), and
// stays linear in the value's length (a regex that retried from every `eyJ` did not). The
// decoded `role` decides, so stray text containing `eyJ` cannot raise a false finding.
const TOKEN_RUN = /[\w.-]+/g;

/** True when any JWT in the value carries `"role": "service_role"` in its payload. */
function hasServiceRoleJwt(value: string): boolean {
  for (const [run] of value.matchAll(TOKEN_RUN)) {
    const parts = run.split(".");
    for (let i = 0; i + 2 < parts.length; i++) {
      const payloadSegment = parts[i + 1] ?? "";
      if (!payloadSegment || !(parts[i] ?? "").includes("eyJ")) continue;
      if (decodeJwtPayload(payloadSegment)?.role === "service_role") return true;
    }
  }
  return false;
}

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/** The decoded payload object, or null for anything that is not base64url-encoded JSON. */
function decodeJwtPayload(segment: string): Record<string, unknown> | null {
  if (segment.length % 4 === 1) return null; // never valid base64
  try {
    const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    // Cheap pre-check so long junk values are not parsed segment by segment: a payload with a
    // role key contains `role`, or a JSON \u escape that could spell it.
    if (!binary.includes("role") && !binary.includes("\\u")) return null;
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(UTF8.decode(bytes));
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function findPublicSecrets(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || !value) continue;
    for (const [looksLike, what] of SECRET_SHAPES) {
      if (looksLike(value.trim())) problems.push(`${name} looks like ${what}`);
    }
  }
  return problems;
}
