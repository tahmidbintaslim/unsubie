# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday Gmail users on a desktop Chrome browser, not technical, whose inbox is buried under newsletters and promotions they never chose to keep. They arrive at the website from the Chrome Web Store, a search, or a shared link. Their job on the site is to understand what Unsubie does within seconds, believe it is safe, and install the free extension.

Secondary: privacy-minded and technical readers who want to verify the zero-access claim before installing, and people curious about the planned Pro version.

## Product Purpose

Unsubie is a free Chrome extension that unsubscribes a person from many Gmail senders in one go. It presses Unsubscribe for each sender on Gmail's own Manage subscriptions page and confirms Gmail's dialog. Success for the website is an install by someone who understood what will happen when they press Start.

## Positioning

It never gets access to the inbox. Other bulk-unsubscribe tools ask to read your mail through Google sign-in and process it on their servers. Unsubie has no sign-in, no server and no data collection; it clicks in the Gmail tab the person already has open, using two permissions (`activeTab`, `scripting`).

## Operating Context

- The person opens Gmail's Manage subscriptions page, clicks the extension icon, presses "Load senders", ticks the senders to leave, reviews the addresses and confirms. The popup reports a result for each selected sender.
- A simulation with sample senders runs at `/try/` (`/demo/` redirects there).
- The website is the home of the privacy policy the Chrome Web Store listing links to (`/privacy`).

## Capabilities and Constraints

- Free version (ZIP download on the site, no store listing yet): unsubscribe from selected senders on Gmail's Manage subscriptions page, up to 50 per preview; senders without one-click are marked for manual action; stops on Stop, or when the page, account or confirmation can't be verified.
- 10 seconds to undo before anything is sent, with Keep per sender. A sent request can't be recalled; "Get a sender back" lists who you left (popup `localStorage` only) and finds their emails in Gmail. Nothing is selected by default, and only selected senders are processed.
- English Gmail interface only. The page code worked on one real account on 29 Dec 2026 (two senders); the installed popup has not been run there.
- Pro (in development, not released): AI recommendations for senders never opened, sender categories, rules in plain English, newsletter digest. It will use Google sign-in and the Gmail API inside the browser, opt-in. The site must label every Pro mention "In development".
- Later: a local MCP server, a Claude Skill and a Claude Code plugin.
- Not affiliated with Google. "Gmail" may only be used descriptively ("for Gmail").
- Undecided: buying `unsubie.com` (not registered; the site lives at `unsubie.tahmid.space`), Chrome Web Store URL, Pro pricing.

## Brand Commitments

- Name: Unsubie.
- The owner has said nothing visual is fixed: icon, colors and type may all change. A new icon means regenerating the extension's icons and store assets too.
- Voice: plain, friendly, honest about limits. No hype, no fake urgency.

## Evidence on Hand

- Demo: `web/try/` (a simulation, not the extension's code).
- Screenshots of the real popup with invented senders: `docs/store/screenshot-1-pick.png`, `screenshot-2-undo.png`, `screenshot-3-way-back.png`; old demo recording `docs/images/demo-run.gif`.
- Open source repository (MIT), automated tests.
- There are no users, reviews, testimonials, install counts or press yet. Do not invent any.

## Product Principles

1. Say what it does in one sentence a non-technical person understands.
2. Show it working before asking for an install.
3. Earn trust with specifics (what it reads, what it never does), not adjectives.
4. Be honest about limits: a sent request can't be recalled, English only, Pro not ready.
5. One clear next step on every page.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast at least 4.5:1, full keyboard access with visible focus, reduced-motion respected, no horizontal scroll at 360px.
