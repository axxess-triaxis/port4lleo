// Vendored from axxess-triaxis/axxess-suite ts/src/envGuard.ts at v0.6.0 (1eeed68ca7bf39d026d4fea2af04a196a275142f).
// Upstream sha256: 34c3c0061b0029665de0801798d83401f45c5bea51704161304d032aa5e1dc42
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
 */
const SECRET_SHAPES: [RegExp, string][] = [
  [/^sbp_/, "a Supabase personal access token"],
  [/^sb_secret_/, "a Supabase secret key"],
  [/^eyJ[\w-]+\.[\w-]*(cm9sZSI6InNlcnZpY2Vfcm9sZ|InJvbGUiOiJzZXJ2aWNlX3JvbGUi)/, "a Supabase service_role JWT"],
  [/^gh[pousr]_|^github_pat_/, "a GitHub token"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
];

export function findPublicSecrets(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || !value) continue;
    for (const [re, what] of SECRET_SHAPES) {
      if (re.test(value.trim())) problems.push(`${name} looks like ${what}`);
    }
  }
  return problems;
}
