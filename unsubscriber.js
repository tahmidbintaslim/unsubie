// Shared by the extension and the synthetic demo. No network or storage.
(() => {
  if (globalThis.GmailUnsubscriber) return;
  const MAX_SENDERS = 50;
  const ROW = '[role="listitem"], [role="row"], li, tr';
  const DIALOG = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';
  const BUTTON = 'button, [role="button"]';
  const HEADING = 'h1, h2, h3, [role="heading"]';
  const address = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
  const mailIds = (text) => [...new Set((text.match(address) || []).map((email) => email.split("@").map((part, i) => i === 1 ? part.toLowerCase() : part).join("@")))];
  const clean = (text) => text.replace(/\s+/g, " ").trim();
  const visible = (element) => !!(element?.isConnected && element.getBoundingClientRect().width && element.getBoundingClientRect().height &&
    !element.closest('[hidden], [inert], [aria-hidden="true"]') && element.ownerDocument.defaultView.getComputedStyle(element).visibility === "visible");
  const shown = (root, selector) => [...root.querySelectorAll(selector)].filter(visible);
  const label = (element) => clean(element.getAttribute("aria-label") || element.textContent).toLowerCase();
  const actionable = (element) => !element.closest('a, [aria-disabled="true"], :disabled');
  const dialogs = (doc) => shown(doc, DIALOG);
  const isGmailView = (loc) => loc?.origin === "https://mail.google.com" &&
    /^\/mail\/u\/\d+\/$/.test(loc.pathname) && /^#sub(?:scriptions)?\/?$/i.test(loc.hash) && !loc.search;

  const capture = (doc, location = doc.defaultView.location) => {
    if (!isGmailView(location)) return null;
    const headings = shown(doc, HEADING).filter((element) => label(element) === "manage subscriptions");
    const main = headings.length === 1 && headings[0].closest('main, [role="main"]');
    const accounts = shown(doc, '[aria-label^="Google Account:"]').flatMap((element) => mailIds(element.getAttribute("aria-label")));
    if (!main || new Set(accounts).size !== 1) return null;
    return { url: location.href, account: accounts[0], main };
  };

  const rows = (main) => {
    const candidates = [];
    for (const button of shown(main, BUTTON)) {
      const wording = label(button);
      if (button.closest(DIALOG) || !actionable(button) || !/^unsubscribe(?: from .+)?$/.test(wording)) continue;
      const row = button.closest(ROW);
      if (!row || !main.contains(row)) continue;
      const links = shown(row, "a[href]").filter((link) => {
        try {
          const href = new URL(link.href);
          return href.origin === "https://mail.google.com" && href.pathname === row.ownerDocument.defaultView.location.pathname &&
            (/^#sub_m/i.test(href.hash) || /^#search\/from(?:%3a|:)/i.test(href.hash));
        } catch { return false; }
      });
      if (links.length !== 1) continue;
      const nodes = row.ownerDocument.createTreeWalker(links[0], 4); // SHOW_TEXT
      const ids = new Set();
      for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
        const value = clean(node.textContent);
        const found = mailIds(value);
        if (visible(node.parentElement) && found.length === 1 && found[0] === value.replace(/@(.+)$/, (_, domain) => `@${domain.toLowerCase()}`)) ids.add(found[0]);
      }
      if (ids.size !== 1) continue;
      const [id] = ids;
      const senderLabel = wording === "unsubscribe" ? id : clean((button.getAttribute("aria-label") || button.textContent).slice("unsubscribe from ".length));
      candidates.push({ id, label: senderLabel, button });
    }
    const counts = new Map();
    for (const entry of candidates) counts.set(entry.id, (counts.get(entry.id) ?? 0) + 1);
    return candidates.filter(({ id }) => counts.get(id) === 1);
  };

  const matches = (doc, location, reference) => {
    const current = capture(doc, location);
    return current && current.url === reference.url && current.account === reference.account && current.main === reference.main;
  };

  const preview = (doc, location) => {
    const ref = capture(doc, location);
    if (!ref) return { message: "Open Manage subscriptions in English-language desktop Gmail. Unsubie must be able to verify the account." };
    if (dialogs(doc).length) return { message: "Close the open Gmail dialog, then reload senders." };
    const entries = rows(ref.main).slice(0, MAX_SENDERS).map(({ id, label }) => ({ id, label }));
    if (!entries.length) return { message: "No senders could be verified on this page. No requests were sent." };
    return { ref, entries };
  };

  const verifiedDialog = (doc, id) => {
    const open = dialogs(doc);
    if (open.length !== 1) return null;
    const box = open[0];
    const knownLabelIds = (box.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
    const byId = knownLabelIds.map((key) => [...doc.querySelectorAll("[id]")].filter((element) => element.id === key));
    if (byId.some((elements) => elements.length !== 1 || !box.contains(elements[0]) || !visible(elements[0]))) return null;
    const title = clean(byId.length ? byId.map(([element]) => element.textContent).join(" ") :
      box.getAttribute("aria-label") || shown(box, HEADING).map((element) => element.textContent).join(" "));
    const ids = mailIds(title);
    if (!/^unsubscribe from /i.test(title) || ids.length !== 1 || ids[0] !== id) return null;
    const controls = shown(box, BUTTON).filter(actionable);
    const exact = (word) => controls.filter((element) => label(element) === word);
    const confirm = exact("unsubscribe"), cancel = exact("cancel");
    const website = shown(box, 'a, button, [role="button"]').filter((element) => label(element) === "go to website");
    if (cancel.length !== 1) return null;
    if (confirm.length === 1 && website.length === 0) return { box, confirm: confirm[0] };
    if (confirm.length === 0 && website.length === 1) return { box, cancel: cancel[0] };
    return null;
  };

  const runSelection = ({ doc, location, ref, entries, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), onProgress = () => {} }) => {
    let phase = "running";
    let message = "Sending requests for the selected senders.";
    const results = entries.map((entry) => ({ ...entry, outcome: "Not processed" }));
    const snapshot = () => ({ phase, message, results: results.map((entry) => ({ ...entry })) });
    const publish = () => onProgress(snapshot());
    const halt = (text) => {
      if (phase === "running") {
        phase = "stopped";
        message = text;
        publish();
      }
    };
    const active = () => {
      if (phase !== "running") return false;
      if (!matches(doc, location, ref)) halt("Stopped: Gmail’s view or account changed. Reload senders before trying again.");
      return phase === "running";
    };
    const waitFor = async (check) => {
      for (let i = 0; i < 30 && active(); i++) {
        if (check()) return true;
        await sleep(100);
      }
      return false;
    };

    const done = (async () => {
      publish();
      try {
        for (const result of results) {
          if (!active()) break;
          if (dialogs(doc).length) { halt("Stopped: a Gmail dialog was already open. No further requests were sent."); break; }
          const candidate = rows(ref.main).find((entry) => entry.id === result.id && entry.label === result.label);
          if (!candidate) { halt("Stopped: a selected sender changed or could not be identified."); break; }
          candidate.button.click();
          if (!(await waitFor(() => dialogs(doc).length > 0))) {
            halt("Stopped: Gmail did not show a verifiable confirmation. No further requests were sent.");
            break;
          }
          if (!active()) break;
          const dialog = verifiedDialog(doc, result.id);
          if (!dialog) { halt("Stopped: the confirmation couldn’t be matched to the selected address. Review Gmail manually."); break; }
          if (dialog.confirm) {
            // Count what we actually do, not delivery or completion by the sender.
            dialog.confirm.click();
            result.outcome = "Request sent";
          } else {
            dialog.cancel.click();
            result.outcome = "Needs manual action";
          }
          publish();
          if (!(await waitFor(() => dialogs(doc).length === 0))) {
            halt("Stopped: the Gmail dialog did not close. Check Gmail before retrying.");
            break;
          }
        }
        if (phase === "running") {
          phase = "done";
          message = "Finished checking the selection. Requests may take time to take effect.";
          publish();
        }
      } catch {
        halt("Stopped after an unexpected error. Check Gmail before retrying.");
      }
      return snapshot();
    })();
    return { done, stop: () => halt("Stopped. Any requests already sent can’t be undone."), getState: snapshot };
  };
  globalThis.GmailUnsubscriber = Object.freeze({ MAX_SENDERS, isGmailView, preview, matches, runSelection });
})();
