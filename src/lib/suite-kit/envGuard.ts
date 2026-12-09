// Vendored from axxess-triaxis/axxess-suite ts/src/envGuard.ts at v0.6.1 (54cb5603c83a2dddd5008fc0a33cb093fad5f61f).
// Upstream sha256: a8aa4127d1ea57f459fae30ab069c5d06f5176fbfb0edaa82ca31063ba438cd2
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
 * prefix (`Bearer ghp_...`, `token=sbp_...`) is still caught. The prefix must start a word (`\b`), so
 * it never matches inside a longer identifier such as `release_ghp_...`.
 */
const TOKEN = (prefix: string, body: string) => new RegExp(String.raw`\b` + prefix + body);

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

// header.payload.signature, each base64url; the header of any JWT starts with `eyJ` (`{"`).
const JWT = /(?<![\w-])eyJ[\w-]*\.([\w-]+)\.[\w-]*/g;

/** True when any JWT in the value carries `"role": "service_role"` in its payload. */
function hasServiceRoleJwt(value: string): boolean {
  for (const m of value.matchAll(JWT)) {
    const payload = decodeJwtPayload(m[1] ?? "");
    if (payload && payload.role === "service_role") return true;
  }
  return false;
}

/** The decoded payload object, or null for anything that is not base64url-encoded JSON. */
function decodeJwtPayload(segment: string): Record<string, unknown> | null {
  try {
    const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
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
