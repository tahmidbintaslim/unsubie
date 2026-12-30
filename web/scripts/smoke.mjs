// Build first, then run with Playwright available. Override PLAYWRIGHT_MODULE
// or CHROMIUM_PATH to use a separately installed test runner/browser.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import assert from "node:assert/strict";

const dist = resolve(import.meta.dirname, "../dist");
const config = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../vercel.json"), "utf8"));
const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]));
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2",
};
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const redirect = config.redirects.find((entry) => !entry.has && entry.source === path);
  if (redirect) return res.writeHead(308, { ...headers, Location: redirect.destination }).end();
  const onDisk = config.rewrites.find((entry) => entry.source === path)?.destination ?? path;
  let file = resolve(dist, "." + onDisk);
  if (file !== dist && !file.startsWith(dist + sep)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end("Not found");
  res.writeHead(200, { ...headers, "Content-Type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});

const serveOnly = process.argv.includes("--serve");
await new Promise((done) => server.listen(serveOnly ? 4173 : 0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
if (serveOnly) {
  console.log(base);
} else {
  let browser;
  try {
    const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    const routes = ["/", "/try/", "/docs/", "/privacy", "/demo/"];
    for (const reducedMotion of ["no-preference", "reduce"]) {
      for (const width of [320, 360, 390, 768, 1280]) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
        for (const route of routes) {
          const response = await page.goto(base + route, { waitUntil: "networkidle" });
          const tag = `${route}: ${width}px, motion ${reducedMotion}`;
          assert.equal(response.status(), 200, tag);
          assert.match(response.headers()["content-security-policy"], /frame-ancestors 'none'/, tag);
          assert.equal(await page.locator("h1").count(), 1, tag);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, tag);
          assert.equal(await page.locator(".site-head .brand").isVisible(), true, tag);
          if (route === "/docs/") assert.equal(await page.locator(".toc").getAttribute("open") !== null, width >= 900, tag);
        }
        assert.deepEqual(errors, [], `${width}px, motion ${reducedMotion}`);
        await context.close();
      }
    }
    const home = await browser.newPage();
    await home.goto(base + "/");
    const local = await home.evaluate(() => [...document.querySelectorAll("a[href], img[src]")].map((el) => el.href || el.src).filter((url) => url.startsWith(location.origin)));
    for (const url of new Set(local)) {
      const response = await home.request.get(url);
      assert.equal(response.status(), 200, url);
      const { hash } = new URL(url);
      if (hash) assert.ok((await response.text()).includes(`id="${hash.slice(1)}"`), `${url}: no such section`);
    }
    // A touch phone can't load an extension: it gets the link to send, not the ZIP steps. The header stays with the reader.
    const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await touch.newPage();
    await small.goto(base + "/#install");
    await small.waitForFunction(() => document.documentElement.classList.contains("scrolled"));
    assert.equal(await small.locator(".share").isVisible(), true);
    assert.equal(await small.locator(".install-steps").isVisible(), false);
    assert.equal(await small.locator(".site-head").evaluate((el) => Math.round(el.getBoundingClientRect().top)), 0);
    await touch.close();
    const phone = await browser.newPage({ viewport: { width: 320, height: 800 } });
    await phone.goto(base + "/try/");
    assert.equal(await phone.locator("input:checked").count(), 0);
    assert.equal(await phone.locator("#sample-review").isDisabled(), true);
    await phone.getByLabel(/Flash Sale/).check();
    await phone.getByLabel(/Example Travel/).check();
    await phone.locator("#sample-review").click();
    assert.deepEqual(await phone.locator("#sample-addresses li").allTextContents(), ["deals@example.com", "travel@example.com"]);
    await phone.locator("#sample-run").click();
    await phone.getByText("Simulation finished. No real requests were sent.").waitFor();
    assert.deepEqual(await phone.locator("#sample-outcomes li").allTextContents(),
      ["deals@example.com: Request sent (simulated)", "travel@example.com: Needs manual action"]);
    await phone.locator("#sample-report").getByRole("button", { name: "Reset demo" }).click();
    await phone.getByLabel(/Weekend Reads/).check();
    await phone.getByLabel(/Studio Notes/).check();
    await phone.locator("#sample-review").click();
    await phone.locator("#sample-run").click();
    await phone.locator("#sample-stop").click();
    await phone.waitForTimeout(550);
    assert.equal(await phone.getByText("Simulation stopped. Nothing was sent to Gmail.").isVisible(), true);
    assert.equal(await phone.getByText(/Not processed/).count(), 2);
    const zip = await (await phone.request.get(base + "/download/unsubie.zip")).body();
    assert.ok(zip.length > 10_000 && zip.subarray(0, 2).toString() === "PK", "install ZIP");
    // One rival at a time beside Unsubie on phones, the one that is picked.
    await phone.goto(base + "/");
    await phone.getByRole("radio", { name: "Clean Email" }).check();
    assert.deepEqual(await phone.locator(".compare thead th:visible").allTextContents(), ["Unsubie", "Clean Email"]);
    if (process.env.SCREENSHOT_DIR) {
      await phone.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, "unsubie-demo-320.png"), fullPage: true });
      await phone.goto(base + "/");
      await phone.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, "unsubie-home-320.png"), fullPage: true });
      await phone.goto(base + "/docs/");
      await phone.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, "unsubie-help-320.png"), fullPage: true });
    }
    console.log("Chromium passed: 5 routes × 5 widths × 2 motion settings; home page links and images; mobile demo confirm, manual action, Stop, Reset; comparison picker; install ZIP.");
  } finally {
    await browser?.close();
    server.close();
  }
}
