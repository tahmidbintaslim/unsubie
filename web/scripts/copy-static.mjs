// Ship brand assets and the store screenshots the home page shows, and the install ZIP. Not loose extension scripts or test fixtures.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dist = join(import.meta.dirname, "../dist");
const repo = join(import.meta.dirname, "../..");
for (const path of ["brand", "docs/store"]) cpSync(join(repo, path), join(dist, path), { recursive: true });
// The same package the stores get, under a stable name.
execFileSync(process.execPath, [join(repo, "scripts/package.mjs")], { stdio: "inherit" });
const { version } = JSON.parse(readFileSync(join(repo, "manifest.json"), "utf8"));
mkdirSync(join(dist, "download"), { recursive: true });
cpSync(join(repo, "dist", `unsubie-${version}.zip`), join(dist, "download/unsubie.zip"));
mkdirSync(join(dist, "demo"), { recursive: true });
writeFileSync(join(dist, "demo/index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Unsubie demo moved</title><link rel="canonical" href="https://unsubie.tahmid.space/try/"><p><a href="/try/">Open the Unsubie demo</a></p></html>\n');
