// Ship brand assets and the store screenshots the home page shows, not extension scripts, private fixtures, or install ZIPs.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dist = join(import.meta.dirname, "../dist");
const repo = join(import.meta.dirname, "../..");
for (const path of ["brand", "docs/store"]) cpSync(join(repo, path), join(dist, path), { recursive: true });
// Public install is paused until selected-sender safety is verified.
rmSync(join(dist, "download", "unsubie.zip"), { force: true });
mkdirSync(join(dist, "demo"), { recursive: true });
writeFileSync(join(dist, "demo/index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Unsubie demo moved</title><link rel="canonical" href="https://unsubie.tahmid.space/try/"><p><a href="/try/">Open the Unsubie demo</a></p></html>\n');
