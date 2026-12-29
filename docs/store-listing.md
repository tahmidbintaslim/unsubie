# Store listing: Unsubie

Ready to paste. Submitting needs the owner's developer account; see [`submission.md`](submission.md).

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

Changed your mind? Nothing is sent for 10 seconds. Press Keep next to one sender, or Undo for all of them. Noticed later? "Get a sender back" lists who you left and finds their emails, so you can tell Gmail they are not spam.

Unsubie stops if it can’t match Gmail’s confirmation to the selected sender. You can stop a batch at any time. A request that has already gone out can’t be recalled. Results distinguish requests sent, senders needing manual action, and senders not processed.

The extension makes no network requests of its own. It never opens a sender's website; it marks that sender as needing manual action.

Unsubie is not affiliated with or endorsed by Google. Gmail is a trademark of Google LLC. Use of this trademark is subject to Google Permissions.

## Privacy practices

- **Single purpose:** Preview selected Gmail subscription senders and send explicitly authorized unsubscribe requests inside Gmail.
- **Permissions:** `activeTab` identifies the currently selected Gmail tab; `scripting` loads the bundled handler when the user opens Unsubie on Gmail.
- **Data handled locally:** The Gmail account label, sender names and email addresses, and the Manage subscriptions page needed to verify the selection. Treat this as personally identifiable information and website content in the Store disclosure even though it never leaves the browser. The names and addresses of senders the user left, with the date, are saved in the popup's local storage until the user presses Clear list or removes the extension. No OAuth and no remote code.
- **Remote code:** No, I am not using remote code.
- **Certifications:** not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending. Edge Partner Center asks the same questions; give the same answers.
- **Privacy policy:** https://unsubie.tahmid.space/privacy

## Account

- Trader status: **non-trader** (free, no monetization). Switch to trader before any paid tier ships (spec §4).

## Assets

| Asset | Size | Source |
|---|---|---|
| Store icon | 128×128 | `icons/icon128.png` |
| Screenshots (3) | 1280×800 | `docs/store/screenshot-1-pick.png`, `screenshot-2-undo.png`, `screenshot-3-way-back.png` (the real popup, with invented senders) |
| Small promo tile | 440×280 | `docs/store/promo-small-440x280.png` |
| Opera screenshots (3) | 612×408 | `docs/store/opera/*.png` |
| Edge logo | 300×300 | `docs/store/edge-logo-300.png` |
