# Handover

Where Unsubie stands, where everything lives, and what is left. Last updated 18 Dec 2026.

## What it is

Unsubie (formerly UnsubSweep) is a free, MIT-licensed Manifest V3 extension. On Gmail's Manage subscriptions page it presses each Unsubscribe button for you. It never reads email: its only permissions are `activeTab` and `scripting`. A Pro version (`ext/`, WXT + Preact, Gmail API with opt-in AI) is in development and not released.

## Where things live

| What | Where |
|---|---|
| Code | GitHub `tahmidbintaslim/unsubie` (private, renamed from `gmail-auto-unsubscribe`) |
| Free extension | repo root: `manifest.json`, `popup.*`, `unsubscriber.js`, `content.js` |
| Pro core | `ext/` (see `ext/README.md`) |
| Website | `web/` (Vite, GSAP), Vercel project `unsubsweep`, served at https://unsubie.tahmid.space. The old `unsubsweep.vercel.app` and `unsubie.vercel.app` hosts 308 to it. |
| Brand and design system | Figma: https://www.figma.com/design/7QB9fAbGDQAbgUtEZ9jtc8. In the repo: `brand/` (SVG logos), `DESIGN.md`, `docs/brand-guidelines.md` |
| Store packages | `npm run package` builds `dist/unsubie-<version>.zip` (Chrome, Edge, Opera) and `-firefox.zip` |
| Store submission steps and rules | `docs/submission.md`, listing copy in `docs/store-listing.md`, images in `docs/store/` |
| Launch plan | `docs/launch.md` |
| Architecture | `docs/architecture.svg` (source: `docs/architecture.excalidraw`) |

### Figma file contents

- **Brand board:** cover, mark and lockups at 128 to 16px, palette, Figtree type ramp, Lucide icons, voice.
- **Components:**
  - `Logo/Mark`, `Logo/Lockup light`, `Logo/Lockup dark`
  - 12 `Icon/*` components
  - `Button` (Primary, Light, Quiet, with a Label property)
  - `Badge`
- **Variables:** collection `Brand`, 10 colours and 4 radii. Their web code syntax maps to the CSS tokens in `web/src/style.css` (for example `var(--coral-ink)`).
- **Text styles:** Display, Heading, Title, Body, Small.
- **Effect styles:** `Shadow/1` and `Shadow/2`, matching `--shadow-1` and `--shadow-2`.

## Run it

```bash
npm ci && npm ci --prefix ext && npm test     # 164 tests
npm run demo                                  # the extension against a stand-in Gmail page
npm ci --prefix web && npm run build --prefix web && npm run smoke --prefix web
npm run package                               # store zips in dist/
```

## Open pull requests: suggested merge order

1. **#32 Unsubie rename, site monitoring, README hero.** After merging, close #30 and #31; #32 replaces them.
2. **#26 Site QA fixes.** It is built on top of #32, so merge it second. What it does:
   - The install buttons point at a self-hosted `/download/unsubie.zip` instead of GitHub, which 404s while the repo is private.
   - Tap-target fixes and phone-width layout fixes.
   - CodeQL gets the `actions: read` permission.
3. **#24** (confirmation before each sweep), **#25** (Dependabot config), **#27** (security scan on PRs). Review them first: none of them has been reviewed.
4. Dependabot bumps: #23, #28, #29, #33.

**CodeQL "Analyze" fails on every PR.** Code scanning isn't enabled on this private repo. This isn't caused by any of the code. Either turn on GitHub Code Security, or delete `.github/workflows/codeql.yml`.

## Not done yet (owner's decisions or accounts)

- [ ] **Public or private repo.** While it is private:
  - the "Open source" claim can't be checked;
  - the "Source on GitHub" and "Open an issue" links 404;
  - the privacy policy's only contact (GitHub issues) can't be reached.

  Either make the repo public, or change that copy and add a contact email.
- [ ] **Real Gmail test.** Load `dist/unsubie-<version>.zip` unpacked and run it on a real Manage subscriptions page, then replace the store screenshots with real ones.
- [ ] **Store submissions.** Chrome Web Store first, then Edge, Opera and Firefox. Follow `docs/submission.md`. Each needs a developer account; Chrome's has a one-time US$5 fee.
- [ ] **Product Hunt.**
  - Draft launch `1356023` is private, unscheduled, and still named UnsubSweep. Rename it and update the links to unsubie.tahmid.space.
  - Categories already set: Chrome Extensions, Email clients, Productivity.
  - The draft is marked open source, which needs a public source link.
  - Launch only after the Chrome listing is live. The suggested days (16 and 17 Dec) have passed, so ask for new ones.
- [ ] **Search Console.** Verify unsubie.tahmid.space and submit `/sitemap.xml`.
- [ ] **Pro.** Needs a Google OAuth client and Gmail API verification before release. See `ext/README.md`.

## Fixed constants: don't change

- The Firefox add-on id stays `unsubsweep@unsubsweep.vercel.app`. Changing it would create a new listing.
- Extension permissions stay `activeTab` and `scripting`. Any new permission triggers a new store review and changes the privacy story.
