# Unsubie release gate

The site is preview-only. Do not publish a Store download or Product Hunt launch until the following are checked from the actual packaged build:

1. Use a disposable Chrome profile with a disposable Gmail account. Record the tested Gmail UI, browser version and the extension commit without recording real addresses.
2. Confirm the preview recognizes Gmail's actual subscription rows, account label and sender address. If Gmail's confirmation has only a display name, Unsubie accepts it only when no other row on the page has that name or a longer one that also appears in the confirmation. Check that this holds on the real page, and that two senders with the same name are both refused.
3. Select three test senders; keep two unchecked. Expected: zero requests to unchecked senders, exact results for selected ones, and no request after Stop. Repeat with duplicate display names, account switch, page navigation, a pre-open dialog and missing controls.
4. Check the preview on the actual Vercel build. Verify the two legacy-host redirects, policy URL, restrictive headers and no public ZIP. Confirm iOS/Android site-only copy; don't claim desktop browser support that hasn't been verified.
5. Re-record the demo and Store screenshots; replace the old all-sender assets in the Store listing and Product Hunt draft. Verify Figma file naming and current artwork independently.
6. Keep experimental Pro unpublished. Review OAuth/data disclosures, sender revisit logic, consent for external actions and residual dependency advisories before a separate release.

Developer-only browser test: run `node test/browser/selection.cjs` with Playwright installed (or set `PLAYWRIGHT_MODULE` to the runner path). This drives the real popup and content scripts in Chromium with a fully intercepted synthetic page; it does not contact Gmail.
