# Unsubie

Unsubie is an open-source browser extension in testing for English-language desktop Gmail. Select the senders you want to leave, review their addresses, then confirm the batch.

[Try the safe demo](https://unsubie.tahmid.space/try/) · [Help](https://unsubie.tahmid.space/docs/) · [Privacy](https://unsubie.tahmid.space/privacy)

**Release status:** No public Store package. The demo is a simulation. The extension still needs verification on a disposable Gmail account before release.

- Nothing is selected by default.
- The extension verifies the Gmail account, the exact address and the matching confirmation. If it cannot, it stops.
- “Request sent” means Gmail’s confirmation was clicked, not that the sender has removed you. A sent request cannot be undone.
- Unsubie doesn’t automatically open a sender’s website, delete messages, request OAuth, or send sender or account data to the developer.

## Develop and test

```sh
npm ci
npm ci --prefix ext
npm test
npm ci --prefix web
npm run build --prefix web
npm run preview --prefix web
```

The root manifest is the v1 extension. Package it locally with `npm run package` for developer QA only. Use a disposable browser profile and Gmail account for any live verification; never use a real inbox for automated QA. Firefox packaging is retained for compatibility, but browser support is not verified. The experimental OAuth prototype under `ext/` is separate, not promoted, and not distributed by the site.

Unsubie is not affiliated with Google. Gmail is a trademark of Google LLC. MIT licensed.
