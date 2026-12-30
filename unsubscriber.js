// Reads Gmail's Manage subscriptions page and unsubscribes from the senders the
// user picked. Shared by the extension and its tests. No network or storage.
// It must stay a classic script (no import/export): chrome.scripting cannot
// inject modules.
//
// Gmail publishes no contract for this page, so the reader accepts several
// shapes (a button inside the row's link, a dialog without an ARIA role, a row
// that shows only a name). The safety rule is the same for all of them: click
// Unsubscribe in a dialog only when that dialog names the sender that was picked.
(() => {
  if (globalThis.GmailUnsubscriber) return;
  const MAX_SENDERS = 50;
  const ROW = '[role="listitem"], [role="row"], li, tr';
  const DIALOG = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], .Kj-JD';
  const BUTTON = 'button, [role="button"]';
  const CONTROL = `${BUTTON}, a`;
  const ADDRESS = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
  // Gmail shows ranges: "20+ emails recently", "10-20 emails recently", "10 or fewer emails recently".
  const COUNT = /(\d[\d,.]*(?:\+|\s*[-–]\s*\d[\d,.]*|\s+or\s+(?:fewer|more))?)\s+(?:recent\s+)?(?:emails?|messages?)\b/i;
  const ONLY_COUNT = new RegExp(`^(?:fewer than |less than |more than |about )?${COUNT.source}`, "i");

  const clean = (text) => (text || "").replace(/\s+/g, " ").trim();
  // The domain is case-insensitive, the part before @ is not.
  const mailIds = (text) => [...new Set(((text || "").match(ADDRESS) || []).map((email) => {
    const at = email.lastIndexOf("@");
    return email.slice(0, at) + email.slice(at).toLowerCase();
  }))];
  const visible = (element) => {
    if (!element?.isConnected || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && element.ownerDocument.defaultView.getComputedStyle(element).visibility === "visible";
  };
  const shown = (root, selector) => [...root.querySelectorAll(selector)].filter(visible);
  const label = (element) => clean(element.getAttribute("aria-label") || element.textContent);
  const says = (element, word) => [element.getAttribute("aria-label"), element.textContent].some((text) => clean(text).toLowerCase() === word);
  const enabled = (element) => !element.closest('[aria-disabled="true"], :disabled');

  const isGmailView = (loc) => loc?.origin === "https://mail.google.com" &&
    /^\/mail\/u\/\d+\/?$/.test(loc.pathname) && /^#sub(?:scriptions)?\/?$/i.test(loc.hash);

  // Gmail responds to the press as well as the click, so send the full sequence.
  const press = (element) => {
    const win = element.ownerDocument.defaultView;
    const Pointer = win.PointerEvent || win.MouseEvent;
    const options = { bubbles: true, cancelable: true, view: win };
    element.focus?.();
    element.dispatchEvent(new Pointer("pointerdown", options));
    element.dispatchEvent(new win.MouseEvent("mousedown", options));
    element.dispatchEvent(new Pointer("pointerup", options));
    element.dispatchEvent(new win.MouseEvent("mouseup", options));
    element.click();
  };

  // "Go to website" dialogs may offer no Cancel, only "Block instead".
  const dismiss = (box) => {
    const win = box.ownerDocument.defaultView;
    for (const type of ["keydown", "keyup"]) box.dispatchEvent(new win.KeyboardEvent(type, { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
  };

  // A row button can sit inside the link that opens the sender's messages. Only
  // the link is cancelled: stopping the event would hide the click from Gmail.
  const blockRowLink = (event) => {
    const link = event.target?.closest?.("a[href]");
    if (link && /#(?:sub_m|search\/from)/i.test(link.href)) event.preventDefault();
  };

  const isRowButton = (element) => enabled(element) && !element.closest(DIALOG) &&
    /^unsubscribe(?: from .+)?$/i.test(label(element)) &&
    !shown(element.parentElement, CONTROL).some((other) => says(other, "cancel"));

  // The open dialog, or null. A dialog without a role is the closest box around a
  // visible Cancel button that also holds an action and none of the sender rows.
  const describe = (box) => {
    const controls = shown(box, CONTROL).filter(enabled);
    const only = (word) => {
      const found = controls.filter((element) => says(element, word));
      return found.length === 1 ? found[0] : null;
    };
    return { box, confirm: only("unsubscribe"), website: only("go to website"), close: only("cancel") || only("close") };
  };
  const dialogs = (doc) => {
    const marked = shown(doc, DIALOG).filter((box, _, all) => !all.some((other) => other !== box && other.contains(box)));
    if (marked.length) return marked.map(describe);
    const rowButtons = shown(doc, BUTTON).filter(isRowButton);
    for (const cancel of shown(doc, CONTROL).filter((element) => says(element, "cancel"))) {
      let box = cancel.parentElement;
      for (let depth = 0; box && box !== doc.body && depth < 4; depth += 1, box = box.parentElement) {
        if (rowButtons.some((button) => box.contains(button))) break;
        const found = describe(box);
        // Climb one more level when the buttons sit apart from the text that names the sender.
        if (found.confirm || found.website) {
          const parent = box.parentElement;
          const wider = parent && parent !== doc.body && !rowButtons.some((button) => parent.contains(button));
          return [wider ? describe(parent) : found];
        }
      }
    }
    return [];
  };

  const accountOf = (doc) => {
    const ids = shown(doc, '[aria-label^="Google Account"]').flatMap((element) => mailIds(element.getAttribute("aria-label")));
    return new Set(ids).size === 1 ? ids[0] : null;
  };

  const rowOf = (button, buttons, main) => {
    const holdsOther = (element) => buttons.some((other) => other !== button && element.contains(other));
    const semantic = button.closest(ROW);
    if (semantic && main.contains(semantic) && !holdsOther(semantic)) return semantic;
    let row = button;
    while (row.parentElement && row.parentElement !== main && !holdsOther(row.parentElement)) row = row.parentElement;
    return row;
  };

  // The row's address, from Gmail's own attributes first, then from what is on screen.
  const addressOf = (row, account) => {
    const nodes = [row, ...row.querySelectorAll("[email], [data-hovercard-id], [title], [aria-label], a[href]")];
    const from = (names) => new Set(nodes.flatMap((node) => names.flatMap((name) => {
      let value = node.getAttribute(name) || "";
      if (name === "href") {
        if (!/#search\/from/i.test(value)) return [];
        try { value = decodeURIComponent(value.split(/from(?:%3a|:)/i).pop()); } catch { return []; }
      }
      return mailIds(value);
    })).filter((id) => id !== account));
    for (const ids of [from(["email", "data-hovercard-id", "href"]), from(["title", "aria-label"]), new Set(mailIds(textOf(row).join(" ")))]) {
      if (ids.size === 1) return [...ids][0];
      if (ids.size > 1) return undefined; // Two addresses in one row: not safe to guess.
    }
    return null;
  };
  const textOf = (row) => {
    const walker = row.ownerDocument.createTreeWalker(row, 4); // SHOW_TEXT
    const parts = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = clean(node.textContent);
      if (text && visible(node.parentElement) && !node.parentElement.closest(BUTTON)) parts.push(text);
    }
    return parts;
  };

  const rows = (main, account) => {
    const buttons = shown(main, BUTTON).filter(isRowButton);
    const found = buttons.map((button) => {
      const row = rowOf(button, buttons, main);
      const text = textOf(row);
      const address = addressOf(row, account);
      const named = /^unsubscribe from (.+)$/i.exec(label(button))?.[1];
      // Skip the one-letter avatar, the address and the email count.
      const name = named || text.find((part) => part.length > 1 && !mailIds(part).length && !ONLY_COUNT.test(part)) || address;
      if (address === undefined || !name) return null;
      const count = COUNT.exec(text.join(" "));
      return { id: address || `name:${name}`, label: name, count: count ? count[1] : null, button };
    }).filter(Boolean);
    return found.filter(({ id }) => found.filter((other) => other.id === id).length === 1);
  };

  const capture = (doc, location = doc.defaultView.location) => {
    if (!isGmailView(location)) return null;
    // Gmail keeps earlier views in the page, hidden.
    const mains = shown(doc, 'main, [role="main"]').filter((main) => shown(main, BUTTON).some(isRowButton));
    return mains.length === 1 ? { url: location.href, account: accountOf(doc), main: mains[0] } : null;
  };
  const matches = (doc, location, reference) => isGmailView(location) && location.href === reference.url &&
    visible(reference.main) && accountOf(doc) === reference.account;

  const preview = (doc, location = doc.defaultView.location) => {
    if (!isGmailView(location)) return { message: "Open Gmail’s Manage subscriptions page first." };
    if (dialogs(doc).length) return { message: "Close the open Gmail dialog, then load your senders again." };
    const ref = capture(doc, location);
    const entries = ref ? rows(ref.main, ref.account).map(({ id, label, count }) => ({ id, label, count })) : [];
    if (entries.length) return { ref, entries };
    const lang = doc.documentElement.lang;
    if (lang && !/^en/i.test(lang)) return { message: "Unsubie reads Gmail in English for now. Switch Gmail’s display language to English in Settings and try again." };
    return { message: "No senders found on this page. If Gmail is still loading, try again in a moment." };
  };

  // The dialog must name the picked sender: by address, or by a name no other row uses.
  const names = (dialog, sender, all, account) => {
    const text = `${dialog.box.getAttribute("aria-label") || ""} ${textOf(dialog.box).join(" ")}`;
    const ids = mailIds(text).filter((id) => id !== account);
    if (ids.length) return ids.length === 1 && ids[0] === sender.id;
    // "Shop" must not pass for a dialog about "Shop Outlet" or "Shopping News".
    const lower = text.toLowerCase();
    const has = (name) => {
      const wanted = name.toLowerCase();
      if (!wanted) return false;
      for (let at = lower.indexOf(wanted); at !== -1; at = lower.indexOf(wanted, at + 1)) {
        if (!/[\p{L}\p{N}]$/u.test(lower.slice(0, at)) && !/^[\p{L}\p{N}]/u.test(lower.slice(at + wanted.length))) return true;
      }
      return false;
    };
    const rivals = all.filter((other) => other.id !== sender.id && other.label.length >= sender.label.length);
    return has(sender.label) && !rivals.some((other) => has(other.label));
  };

  const runSelection = ({ doc, location, ref, entries, undoSeconds = 0, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), onProgress = () => {} }) => {
    let phase = "running";
    let message = "Sending requests for the senders you picked.";
    let undo = undoSeconds; // Seconds left before the first request goes out.
    const results = entries.map(({ id, label }) => ({ id, label, outcome: "Not processed" }));
    const snapshot = () => ({ phase, message, undo, results: results.map((entry) => ({ ...entry })) });
    const publish = () => onProgress(snapshot());
    const halt = (text) => {
      if (phase !== "running") return;
      phase = "stopped";
      message = text;
      undo = 0;
      publish();
    };
    const active = () => {
      if (phase === "running" && !matches(doc, location, ref)) halt("Stopped: Gmail’s page or account changed. Load your senders again to continue.");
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
      doc.addEventListener("click", blockRowLink, { capture: true });
      publish();
      try {
        while (undo > 0) {
          await sleep(1000);
          if (!active()) return snapshot();
          undo -= 1;
          publish();
        }
        for (const [index, result] of results.entries()) {
          if (result.outcome === "Kept") continue;
          if (index) await sleep(600);
          if (!active()) break;
          if (dialogs(doc).length) { halt("Stopped: a Gmail dialog was already open. No more requests were sent."); break; }
          const listed = rows(ref.main, ref.account);
          const sender = listed.find((entry) => entry.id === result.id && entry.label === result.label);
          if (!sender) { halt(`Stopped: ${result.label} is no longer on the page.`); break; }
          sender.button.scrollIntoView?.({ block: "center" });
          await sleep(250);
          if (!active()) break;
          if (result.outcome === "Kept") continue;
          press(sender.button);
          if (!(await waitFor(() => dialogs(doc).length > 0))) {
            halt("Stopped: Gmail did not ask for confirmation. Check that sender in Gmail before you try again.");
            break;
          }
          if (!active()) break;
          const open = dialogs(doc);
          const dialog = open.length === 1 && names(open[0], sender, listed, ref.account) ? open[0] : null;
          if (!dialog || !!dialog.confirm === !!dialog.website) {
            halt(`Stopped: Gmail’s confirmation could not be matched to ${result.label}. Nothing was sent for it.`);
            break;
          }
          // This counts what was clicked. The sender decides when the emails stop.
          const kept = result.outcome === "Kept";
          const button = (!kept && dialog.confirm) || dialog.close;
          if (button) press(button);
          else dismiss(dialog.box);
          if (!kept) result.outcome = dialog.confirm ? "Request sent" : "Needs manual action";
          publish();
          if (!(await waitFor(() => dialogs(doc).length === 0))) {
            halt("Stopped: the Gmail dialog did not close. Check Gmail before you try again.");
            break;
          }
        }
        if (phase === "running") {
          phase = "done";
          message = "Done.";
          publish();
        }
      } catch {
        halt("Stopped after an unexpected error. Check Gmail before you try again.");
      } finally {
        doc.removeEventListener("click", blockRowLink, { capture: true });
      }
      return snapshot();
    })();
    const stop = () => halt(undo > 0 ? "Undone. Nothing was sent." : "Stopped. No more requests will be sent.");
    // Takes one waiting sender out of the run. Too late once its request is sent.
    const keep = (id) => {
      const result = results.find((entry) => entry.id === id);
      if (phase !== "running" || result?.outcome !== "Not processed") return;
      result.outcome = "Kept";
      publish();
    };
    return { done, stop, keep, getState: snapshot };
  };
  globalThis.GmailUnsubscriber = Object.freeze({ MAX_SENDERS, isGmailView, preview, matches, runSelection });
})();
