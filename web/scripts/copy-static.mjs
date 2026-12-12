// After `vite build`: copy the live demo and what it fetches into dist at the
// same paths they have in the repo, so /demo/ works on the deployed site.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(web, "..");
const dist = join(web, "dist");

// docs/store and docs/images sit beside the built docs/index.html page.
for (const path of [
  "demo",
  "test/fixtures",
  "popup.html",
  "popup.js",
  "unsubscriber.js",
  "content.js",
  "fonts",
  "icons",
  "docs/images",
  "docs/store",
  "brand",
]) {
  mkdirSync(dirname(join(dist, path)), { recursive: true });
  cpSync(join(repo, path), join(dist, path), { recursive: true });
}

// The install download: build the store zip from the repo's own files and serve it at a stable URL.
execFileSync(process.execPath, [join(repo, "scripts/package.mjs")], { stdio: "inherit" });
const { version } = JSON.parse(readFileSync(join(repo, "manifest.json"), "utf8"));
mkdirSync(join(dist, "download"), { recursive: true });
cpSync(join(repo, "dist", `unsubsweep-${version}.zip`), join(dist, "download/unsubsweep.zip"));
