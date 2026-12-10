// Vendors the parts of the AXXESS Suite TS kit (@axxess-suite/kit, axxess-triaxis/axxess-suite
// ts/src/) that PORT4LLEO uses into src/lib/suite-kit/, verbatim, at one pinned tag (plan step 18).
//
//   node scripts/sync-suite-kit.mjs           fetch the files at KIT.commit and write them
//   node scripts/sync-suite-kit.mjs --check   offline: fail if a vendored file was edited by hand
//                                             or comes from another tag (CI runs this)
//
// Vendored rather than a git dependency: next.config.ts imports the env guard, and Node will not
// strip types from .ts files under node_modules. To move to a newer kit, change KIT (tag, commit
// and each file's sha256 at that commit) and run the script without --check.
//
// The sha256 of each upstream file is pinned here, not only in the vendored file's header, so a
// hand edit cannot pass --check by rewriting the header too, and the fetch refuses a file that
// does not match the pin.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const KIT = {
  repo: "axxess-triaxis/axxess-suite",
  tag: "v0.6.2",
  commit: "c3987209e37ba0fa46f65420cfe45dfa4e333889",
  sha256: {
    "envGuard.ts": "78bab0d4fc8b789cd058f90b8187e01bb132200679309abbb82076279736e908",
    "models.ts": "cdc9952df07df7f1e80c7218f5bf9d0927bf35eb6b1e42ff80852b5c48341397",
  },
};
const FILES = Object.keys(KIT.sha256);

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
    if (head !== header(file, KIT.sha256[file])) problems.push(`${file}: header is not for ${KIT.tag}`);
    else if (sha256(body) !== KIT.sha256[file]) problems.push(`${file}: edited by hand (sha256 differs from the pin)`);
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
    if (sha256(body) !== KIT.sha256[file]) throw new Error(`${url}: sha256 ${sha256(body)} does not match the pin`);
    writeFileSync(outDir + file, header(file, sha256(body)) + body);
    console.log(`wrote src/lib/suite-kit/${file}`);
  }
}
