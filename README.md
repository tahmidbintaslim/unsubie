# Unsubie

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
    <img src="brand/logo.svg" alt="Unsubie" width="260">
  </picture>
</p>

[![CI](https://github.com/tahmidbintaslim/unsubie/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tahmidbintaslim/unsubie/actions/workflows/ci.yml)
[![CodeQL](https://github.com/tahmidbintaslim/unsubie/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/tahmidbintaslim/unsubie/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/github/license/tahmidbintaslim/unsubie)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/tahmidbintaslim/unsubie/main)](https://github.com/tahmidbintaslim/unsubie/commits/main)
[![GitHub stars](https://img.shields.io/github/stars/tahmidbintaslim/unsubie?style=flat)](https://github.com/tahmidbintaslim/unsubie/stargazers)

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

The website's optional env vars are listed in [`web/.env.example`](web/.env.example): `VITE_SENTRY_DSN` (Sentry errors and 10% of traces) and `VITE_CLARITY_PROJECT_ID` (Microsoft Clarity). Unset, neither SDK loads. The extension uses neither.

Status, locations and open decisions: [`docs/HANDOVER.md`](docs/HANDOVER.md). Before any release: [`docs/release-checklist.md`](docs/release-checklist.md). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md). Vulnerabilities: [SECURITY.md](SECURITY.md).

Unsubie is not affiliated with Google. Gmail is a trademark of Google LLC. [MIT](LICENSE) licensed.
