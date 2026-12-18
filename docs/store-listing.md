# Store listing: Unsubie

Draft for review after live disposable-account QA. Do not upload or publish yet. Existing screenshots show an obsolete all-sender workflow and must be regenerated.

## Name

`Unsubie: Bulk Unsubscribe for Gmail™`

## Summary

```
<!-- summary -->
Choose which Gmail newsletters to leave. Review the selected senders before sending unsubscribe requests.
```

## Detailed description

In English-language desktop Gmail, open Manage subscriptions and load senders in Unsubie. Check only the addresses you want to leave. Review the selection, then confirm the exact number of requests.

Unsubie stops if it can’t match Gmail’s confirmation to the selected sender. You can stop a batch, but requests already sent can’t be undone. Results distinguish requests sent, senders needing manual action, and senders not processed.

Unsubie is not affiliated with Google. Gmail is a trademark of Google LLC.

## Privacy practices

- **Single purpose:** Preview selected Gmail subscription senders and send explicitly authorized unsubscribe requests inside Gmail.
- **Permissions:** `activeTab` identifies the currently selected Gmail tab; `scripting` loads the bundled handler when the user requests a preview.
- **Data handled locally:** The Gmail account label, sender names and email addresses, and the Manage subscriptions page needed to verify the selection. Treat this as personally identifiable information and website content in the Store disclosure even though it stays in tab memory. No OAuth, remote code, or persistent storage.
- **Privacy policy:** https://unsubie.tahmid.space/privacy
