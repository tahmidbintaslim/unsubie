// Extension-side session. The popup can request a list and confirm one exact
// subset. A page change, an old popup, or a reused preview cannot start work.
(() => {
  if (globalThis.__unsubieSelectionLoaded) return;
  globalThis.__unsubieSelectionLoaded = true;
  const { preview, matches, runSelection, MAX_SENDERS } = globalThis.GmailUnsubscriber;
  const UNDO_SECONDS = 10;
  let pending = null;
  let run = null;
  const sessionId = crypto.randomUUID();
  let revision = 0;
  let state = { sessionId, revision, phase: "idle", message: "Pick the senders you want to leave." };
  const publish = (next) => {
    state = { ...next, sessionId, revision: ++revision };
    try {
      if (chrome.runtime.id) {
        chrome.runtime.sendMessage({ type: "UNSUBIE_PROGRESS", state }).catch(() => {});
        return;
      }
    } catch { /* Invalidated after an extension reload. */ }
    run?.stop();
  };

  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (sender.id !== chrome.runtime.id || sender.tab || !request) return;
    const fail = (message) => reply({ state, message });
    if (request.action === "STATUS") return reply({ state });
    if (request.action === "STOP") {
      run?.stop();
      return reply({ state });
    }
    if (request.action === "KEEP") {
      run?.keep(request.id);
      return reply({ state });
    }
    if (request.action === "PREVIEW") {
      if (run) return fail("Unsubie is still working on the last batch.");
      pending = null;
      const result = preview(document);
      if (!result.entries) return fail(result.message);
      const token = crypto.randomUUID();
      pending = { ...result, token, expires: Date.now() + 600000 };
      return reply({ state, token, entries: result.entries });
    }
    if (request.action !== "CONFIRM") return;
    if (run) return fail("Unsubie is still working on the last batch.");
    const chosen = request.ids;
    const selection = pending;
    pending = null;
    if (!selection || request.token !== selection.token || Date.now() >= selection.expires ||
        !Array.isArray(chosen) || chosen.length < 1 || chosen.length > MAX_SENDERS || new Set(chosen).size !== chosen.length) {
      return fail("This list is out of date. Load your senders again.");
    }
    const entries = chosen.map((id) => selection.entries.find((entry) => entry.id === id));
    if (entries.some((entry) => !entry) || !matches(document, location, selection.ref)) {
      return fail("The Gmail page or account changed. Load your senders again.");
    }
    run = runSelection({ doc: document, location, ref: selection.ref, entries, undoSeconds: UNDO_SECONDS, onProgress: publish });
    run.done.finally(() => { run = null; });
    return reply({ state });
  });
})();
