// Vendors the parts of the AXXESS Suite TS kit (@axxess-suite/kit, axxess-triaxis/axxess-suite
// ts/src/) that PORT4LLEO uses into src/lib/suite-kit/, verbatim, at one pinned tag (plan step 18).
//
//   node scripts/sync-suite-kit.mjs           fetch the files at KIT.commit and write them
//   node scripts/sync-suite-kit.mjs --check   offline: fail if a vendored file was edited by hand
//                                             or comes from another tag (CI runs this)
//
// Vendored rather than a git dependency: next.config.ts imports the env guard, and Node will not
// strip types from .ts files under node_modules. To move to a newer kit, change KIT and run the
// script without --check.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const KIT = {
  repo: "axxess-triaxis/axxess-suite",
  tag: "v0.6.0",
  commit: "1eeed68ca7bf39d026d4fea2af04a196a275142f",
};
const FILES = ["envGuard.ts", "models.ts"];

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = `${root}src/lib/suite-kit/`;
const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

function header(file, hash) {
  return [
    `// Vendored from ${KIT.repo} ts/src/${file} at ${KIT.tag} (${KIT.commit}).`,
    `// Upstream sha256: ${hash}`,
    "// Do not edit: change the kit, then run `node scripts/sync-suite-kit.mjs`.",
    "",
  ].join("\n");
}

function split(text) {
  const lines = text.split("\n");
  return { head: lines.slice(0, 3).join("\n") + "\n", body: lines.slice(3).join("\n") };
}

if (process.argv.includes("--check")) {
  const problems = [];
  for (const file of FILES) {
    let text;
    try {
      text = readFileSync(outDir + file, "utf8").replace(/\r\n/g, "\n");
    } catch {
      problems.push(`${file}: missing`);
      continue;
    }
    const { head, body } = split(text);
    const recorded = /Upstream sha256: ([0-9a-f]{64})/.exec(head)?.[1];
    if (!recorded || head !== header(file, recorded)) problems.push(`${file}: header is not for ${KIT.tag}`);
    else if (sha256(body) !== recorded) problems.push(`${file}: edited by hand (sha256 differs from upstream)`);
  }
  if (problems.length > 0) {
    console.error(`suite-kit is out of date:\n- ${problems.join("\n- ")}\nRun: node scripts/sync-suite-kit.mjs`);
    process.exit(1);
  }
  console.log(`suite-kit matches ${KIT.repo}@${KIT.tag}: ${FILES.join(", ")}`);
} else {
  mkdirSync(outDir, { recursive: true });
  for (const file of FILES) {
    const url = `https://raw.githubusercontent.com/${KIT.repo}/${KIT.commit}/ts/src/${file}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    const body = (await response.text()).replace(/\r\n/g, "\n");
    writeFileSync(outDir + file, header(file, sha256(body)) + body);
    console.log(`wrote src/lib/suite-kit/${file}`);
  }
}
