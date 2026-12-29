# Store listing: Unsubie

Draft for review after live disposable-account QA. Do not upload or publish yet. Existing screenshots show an obsolete all-sender workflow and must be regenerated.

## Name

`Unsubie: Bulk Unsubscribe for Gmail™` (same as `manifest.json`). Google's branding rules want "for" plus ™ when a name refers to a Google product: https://developer.chrome.com/docs/webstore/branding

## Summary

```
<!-- summary -->
Choose which Gmail newsletters to leave. Review the selected senders before sending unsubscribe requests.
```

## Category and language

Productivity (Workflow & Planning). English.

## Detailed description

In English-language desktop Gmail, click Unsubie to open Manage subscriptions and list your senders. Tick only the ones you want to leave. Review the selection, then confirm the exact number of requests.

Unsubie stops if it can’t match Gmail’s confirmation to the selected sender. You can stop a batch, but requests already sent can’t be undone. Results distinguish requests sent, senders needing manual action, and senders not processed.

The extension makes no network requests of its own. It never opens a sender's website; it marks that sender as needing manual action.

Unsubie is not affiliated with or endorsed by Google. Gmail is a trademark of Google LLC. Use of this trademark is subject to Google Permissions.

## Privacy practices

- **Single purpose:** Preview selected Gmail subscription senders and send explicitly authorized unsubscribe requests inside Gmail.
- **Permissions:** `activeTab` identifies the currently selected Gmail tab; `scripting` loads the bundled handler when the user opens Unsubie on Gmail.
- **Data handled locally:** The Gmail account label, sender names and email addresses, and the Manage subscriptions page needed to verify the selection. Treat this as personally identifiable information and website content in the Store disclosure even though it stays in tab memory. No OAuth, remote code, or persistent storage.
- **Remote code:** No, I am not using remote code.
- **Certifications:** not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending. Edge Partner Center asks the same questions; give the same answers.
- **Privacy policy:** https://unsubie.tahmid.space/privacy

## Account

- Trader status: **non-trader** (free, no monetization). Switch to trader before any paid tier ships (spec §4).

## Assets

| Asset | Size | Source |
|---|---|---|
| Store icon | 128×128 | `icons/icon128.png` |
| Screenshots (3) | 1280×800 | `docs/store/screenshot-1-ready.png`, `screenshot-2-running.png`, `screenshot-3-swept.png` (captured from the demo; the left pane is labelled a stand-in) |
| Small promo tile | 440×280 | `docs/store/promo-small-440x280.png` |
| Opera screenshots (3) | 612×408 | `docs/store/opera/*.png` |
| Edge logo | 300×300 | `docs/store/edge-logo-300.png` |
