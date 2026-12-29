const el = (id) => document.getElementById(id);
const load = el("loadBtn");
const selection = el("selection");
const review = el("review");
const reviewBtn = el("reviewBtn");
const confirm = el("confirmBtn");
const stop = el("stopBtn");
const status = el("status");
const results = el("results");
const { isGmailView } = globalThis.GmailUnsubscriber;

let tabId = null;
let token = null;
let entries = [];
let chosen = [];
let busy = false;
let sessionId = null;
let revision = -1;

const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const gmailTab = (tab) => {
  try { return Number.isInteger(tab.id) && isGmailView(new URL(tab.url)); }
  catch { return false; }
};
const send = (action, fields = {}) => chrome.tabs.sendMessage(tabId, { action, ...fields }, { frameId: 0 });
const show = (state, { allowNewSession = false } = {}) => {
  if (!state || !state.sessionId || !Number.isInteger(state.revision)) return;
  if (sessionId !== state.sessionId) {
    if (!allowNewSession) return;
    sessionId = state.sessionId;
    revision = -1;
  }
  // Runtime progress and sendMessage replies arrive independently. A fast
  // result can beat the acknowledgement from the same confirmation.
  if (state.revision < revision) return;
  revision = state.revision;
  status.textContent = state.message;
  stop.hidden = state.phase !== "running";
  load.disabled = !stop.hidden;
  if (state.results) {
    results.replaceChildren(...state.results.map(({ label, id, outcome }) => {
      const item = document.createElement("li");
      item.textContent = `${label === id ? id : `${label} (${id})`}: ${outcome}`;
      return item;
    }));
    results.hidden = false;
  }
};
const sync = () => {
  chosen = [...selection.querySelectorAll("input:checked")].map((input) => input.value);
  reviewBtn.disabled = chosen.length === 0;
  reviewBtn.textContent = chosen.length ? `Review ${chosen.length} selected` : "Review selection";
};

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "UNSUBIE_PROGRESS" && sender.id === chrome.runtime.id && sender.tab?.id === tabId && sender.frameId === 0) show(message.state);
});

load.addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  load.disabled = true;
  selection.hidden = review.hidden = results.hidden = true;
  token = null;
  status.textContent = "Loading senders…";
  try {
    const tab = await activeTab();
    if (!gmailTab(tab)) {
      status.textContent = "Open Manage subscriptions in English-language desktop Gmail.";
      return;
    }
    tabId = tab.id;
    await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: ["unsubscriber.js", "content.js"] });
    const response = await send("PREVIEW");
    show(response?.state, { allowNewSession: true });
    if (!response?.token) {
      status.textContent = response?.message || "Couldn’t verify senders. No requests were sent.";
      return;
    }
    token = response.token;
    entries = response.entries;
    el("senders").replaceChildren(...entries.map(({ id, label }) => {
      const row = document.createElement("label");
      row.className = "option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = id;
      const name = document.createElement("span");
      name.textContent = label;
      if (label !== id) {
        const address = document.createElement("small");
        address.textContent = id;
        name.append(address);
      }
      row.append(input, name);
      return row;
    }));
    selection.hidden = false;
    sync();
    status.textContent = `${entries.length} verified senders shown. Nothing is selected by default.`;
    el("senders").querySelector("input")?.focus();
  } catch {
    status.textContent = "Couldn’t load senders. Reload Gmail and try again.";
  } finally {
    busy = false;
    load.disabled = !stop.hidden;
  }
});

selection.addEventListener("change", sync);
reviewBtn.addEventListener("click", () => {
  if (!chosen.length || !token) return;
  el("reviewNames").replaceChildren(...chosen.map((id) => {
    const item = document.createElement("li");
    const { label } = entries.find((entry) => entry.id === id);
    item.textContent = label === id ? id : `${label} (${id})`;
    return item;
  }));
  confirm.textContent = `Send ${chosen.length} unsubscribe ${chosen.length === 1 ? "request" : "requests"}`;
  selection.hidden = true;
  review.hidden = false;
  el("reviewTitle").focus();
});
el("backBtn").addEventListener("click", () => {
  review.hidden = true;
  selection.hidden = false;
  reviewBtn.focus();
});
confirm.addEventListener("click", async () => {
  if (!token || busy) return;
  busy = true;
  const approval = token;
  token = null;
  load.disabled = true;
  confirm.disabled = true;
  try {
    const tab = await activeTab();
    if (!gmailTab(tab) || tab.id !== tabId) {
      status.textContent = "The active tab changed. Reload senders.";
      return;
    }
    const response = await send("CONFIRM", { token: approval, ids: chosen });
    show(response?.state);
    if (response?.message || !response) status.textContent = response?.message || "Couldn’t verify the run. Check Gmail before retrying.";
  } catch {
    status.textContent = "Lost contact with the Gmail tab. Check Gmail before retrying.";
  } finally {
    busy = false;
    confirm.disabled = false;
    review.hidden = true;
    load.disabled = !stop.hidden;
    (stop.hidden ? load : stop).focus();
  }
});

stop.addEventListener("click", async () => {
  try { show((await send("STOP"))?.state); }
  catch { status.textContent = "Couldn’t reach the original Gmail tab. Close that tab to prevent further actions."; }
  if (stop.hidden) load.focus();
});

(async () => {
  try {
    const tab = await activeTab();
    if (!gmailTab(tab) || busy) return;
    tabId = tab.id;
    const response = await send("STATUS");
    if (!busy) show(response?.state, { allowNewSession: true });
  } catch { /* First open, before injection. */ }
})();
