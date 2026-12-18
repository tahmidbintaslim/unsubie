import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { readRepoFile as read } from "./dom.js";
const doc = (source) => new JSDOM(source).window.document;

describe("public preview", () => {
  const home = doc(["web/index.html", "web/src/partials/header.html", "web/src/partials/footer.html"].map(read).join("\n"));
  const privacy = read("web/privacy.html");
  const demo = doc(read("web/try/index.html"));
  it("uses the simulation as the public call to action", () => {
    expect(home.querySelector(".hero .button").getAttribute("href")).toBe("/try/");
    expect(home.querySelector("h1").textContent).toContain("Keep the newsletters");
    expect(home.body.textContent).toContain("No public store download");
    expect(home.querySelector('[href*="#install"]')).toBeNull();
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
    const permissions = [...doc(privacy).querySelectorAll("#permissions code")].map((el) => el.textContent);
    expect(permissions).toEqual(JSON.parse(read("manifest.json")).permissions);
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
});
