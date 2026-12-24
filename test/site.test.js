import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { readRepoFile as read } from "./dom.js";
const doc = (source) => new JSDOM(source).window.document;

describe("public preview", () => {
  const home = doc(["web/index.html", "web/src/partials/header.html", "web/src/partials/footer.html"].map(read).join("\n"));
  const privacy = read("web/privacy.html");
  const demo = doc(read("web/try/index.html"));
  it("puts the hero headline in the HTML, not behind JavaScript", () => {
    expect(home.querySelector("h1").textContent).toMatch(/Unsubscribe from every newsletter in one click/);
  });
  it("loads no scroll animation when reduced motion is preferred", () => {
    const main = read("web/src/main.ts");
    expect(main).toMatch(/prefers-reduced-motion: reduce/);
    expect(main).toMatch(/if \(!reducedMotion\) requestAnimationFrame/);
    // GSAP only ever arrives through a dynamic import inside reveal().
    expect(main).not.toMatch(/^import /m);
  });
  it("labels every Pro block as in development", () => {
    const pro = [...home.querySelectorAll(".pro")];
    expect(pro.length).toBe(2);
    for (const el of pro) expect(el.textContent).toMatch(/In development/);
  });
  it("ships every scene photo the stylesheet points at", () => {
    const css = read("web/src/style.css");
    const photos = [...css.matchAll(/url\("\/scenes\/([a-z]+\.webp)"\)/g)].map((m) => m[1]);
    expect(photos.sort()).toEqual(["dawn.webp", "dusk.webp", "forest.webp", "night.webp", "sea.webp"]);
    for (const file of photos) expect(existsSync(`web/public/scenes/${file}`), file).toBe(true);
    // The dark layer behind the caption must span the scene on both layouts.
    expect(css).toMatch(/\.screen\.flip::before \{ left: 0; right: 0;/);
  });
  it("keeps public installation paused and offers the demo instead", () => {
    const docs = doc(read("web/docs/index.html"));
    for (const page of [home, docs, demo]) expect(page.querySelector('a[href*="/download/"]')).toBeNull();
    expect(docs.body.textContent).toMatch(/Public installation is paused/);
    expect(home.body.textContent).toMatch(/Public downloads are paused/);
    const buttons = [".hero-copy .button", ".site-head .button", ".plan:not(.pro) .button"];
    for (const button of buttons) expect(home.querySelector(button).getAttribute("href"), button).toBe("/try/");
    // #install is now the release status section, never an install call to action.
    for (const link of home.querySelectorAll('[href*="#install"]')) expect(link.textContent.trim()).toBe("Release status");
  });
  it("uses a clearly identified simulation, unchecked choices, and no iframes", () => {
    expect(demo.body.textContent).toMatch(/won’t open Gmail/);
    expect(demo.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(1);
    expect(demo.querySelectorAll("input[checked], iframe")).toHaveLength(0);
  });
  it("describes sender and account data and matches manifest permissions", () => {
    expect(privacy).toMatch(/Gmail account label/);
    expect(privacy).toMatch(/sender names, addresses/);
    expect(privacy).toMatch(/doesn’t persist or sync/);
    expect(privacy).toMatch(/collects no/i);
    // v1 calls no Google API, so the Limited Use clause does not apply.
    expect(privacy).not.toMatch(/limited use/i);
    for (const text of [privacy, read("docs/store-listing.md")]) expect(text).toMatch(/no network requests of its own/i);
    const permissions = [...doc(privacy).querySelectorAll("#permissions code")].map((el) => el.textContent);
    expect(permissions).toEqual(JSON.parse(read("manifest.json")).permissions);
  });
  it("discloses the website's error monitoring and analytics, and the CSP lets both load", () => {
    expect(read("web/src/main.ts")).toMatch(/VITE_SENTRY_DSN[^]*VITE_CLARITY_PROJECT_ID/);
    expect(privacy).toMatch(/Sentry[^]*Clarity/);
    const csp = JSON.parse(read("vercel.json")).headers[0].headers[0].value;
    expect(csp).toMatch(/script-src [^;]*clarity\.ms/);
    expect(csp).toMatch(/connect-src [^;]*sentry\.io[^;]*clarity\.ms/);
  });
  it("links to the privacy policy, help, the demo and the in-page sections", () => {
    const hrefs = [...home.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    for (const href of ["/privacy", "/docs/", "/try/", "/demo/", "/#how", "/#plans"]) expect(hrefs).toContain(href);
    for (const id of ["how", "safe", "plans"]) expect(home.getElementById(id), id).toBeTruthy();
  });
  it("draws every icon from the one sprite", () => {
    const ids = new Set([...home.querySelectorAll("symbol")].map((el) => el.id));
    const uses = [...home.querySelectorAll("use")].map((el) => el.getAttribute("href").slice(1));
    expect(uses.length).toBeGreaterThanOrEqual(3);
    for (const id of uses) expect(ids.has(id), id).toBe(true);
  });
  it("is honest about the limits and invents no proof", () => {
    const text = home.body.textContent;
    expect(text).toMatch(/no undo/i);
    expect(text).toMatch(/not yet on a live account/i);
    expect(text).not.toMatch(/\b(reviews|rated|trusted by|loved by|users worldwide)\b/i);
  });
  it("has a share image and structured data that claims no ratings", () => {
    expect(existsSync("web/public/og.jpg")).toBe(true);
    const data = JSON.parse(home.querySelector('script[type="application/ld+json"]').textContent);
    expect(data["@type"]).toBe("SoftwareApplication");
    expect(data.offers.price).toBe("0");
    expect(data).not.toHaveProperty("aggregateRating");
  });
  it("keeps the primary URL consistent in search metadata", () => {
    expect(read("web/vite.config.ts")).toContain("https://unsubie.tahmid.space");
    expect(read("web/public/robots.txt")).toContain("https://unsubie.tahmid.space/sitemap.xml");
    expect(read("web/public/sitemap.xml").match(/https:\/\/unsubie\.tahmid\.space/g)).toHaveLength(4);
  });
  it("keeps redirects, privacy and production CSP on the Vercel build", () => {
    const config = JSON.parse(read("vercel.json"));
    expect(config.outputDirectory).toBe("web/dist");
    for (const path of ["/privacy", "/privacy/"]) expect(config.rewrites.find(({ source }) => source === path).destination).toBe("/privacy.html");
    expect(config.redirects.some(({ source, destination }) => source === "/demo/" && destination === "/try/")).toBe(true);
    const csp = config.headers[0].headers.find(({ key }) => key === "Content-Security-Policy").value;
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("unsafe-eval");
  });
  it.each(["unsubsweep.vercel.app", "unsubie.vercel.app"])("sends every %s URL to the same path on unsubie.tahmid.space", (host) => {
    const config = JSON.parse(read("vercel.json"));
    const rules = config.redirects.filter((r) => r.has?.[0]?.value === host);
    // "/:path*" with a host condition does not match "/", so the home page has its own rule.
    expect(rules).toMatchObject([
      { source: "/", destination: "https://unsubie.tahmid.space/", permanent: true },
      { source: "/:path*", destination: "https://unsubie.tahmid.space/:path*", permanent: true },
    ]);
  });
});
