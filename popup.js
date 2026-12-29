const el = (id) => document.getElementById(id);
const steps = ["start", "selection", "review", "run", "history"].map(el);
const { isGmailView, MAX_SENDERS } = globalThis.GmailUnsubscriber;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let tabId = null;
let token = null;
let entries = [];
let chosen = [];
let busy = false;
let sessionId = null;
let revision = -1;

let behindHistory = "start";
const showStep = (id) => steps.forEach((step) => { step.hidden = step.id !== id; });
// A run keeps reporting while the list of left senders is open. Stay on it.
const goTo = (id) => { el("history").hidden ? showStep(id) : behindHistory = id; };
const say = (text = "") => {
  el("status").textContent = text;
  el("status").hidden = !text;
};
const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const gmailTab = (tab) => {
  try { return Number.isInteger(tab.id) && isGmailView(new URL(tab.url)); }
  catch { return false; }
};
const send = (action, fields = {}) => chrome.tabs.sendMessage(tabId, { action, ...fields }, { frameId: 0 });

// The senders the user left, so a mistake can be put right later. It stays in
// this browser: the popup's own localStorage, no permission and no network.
// `pending` is written before a run starts, because Gmail or this popup can be
// closed before the result arrives.
const store = {
  get(key, empty) {
    try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; }
  },
  set(key, value) {
    try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* Storage is off: the run still works. */ }
  },
};
const MAX_LEFT = 500;
const sameSender = (a, b) => a.id === b.id && a.box === b.box;
const addLeft = (senders) => {
  const old = store.get("left", []).filter((sender) => !senders.some((added) => sameSender(added, sender)));
  store.set("left", [...senders, ...old].slice(0, MAX_LEFT));
};
// Senders of a run whose end was never seen may have been left, so list them too.
const allLeft = () => {
  const left = store.get("left", []);
  const unsure = store.get("pending", null)?.senders ?? [];
  return [...unsure.map((sender) => ({ ...sender, unsure: true })), ...left.filter((sender) => !unsure.some((other) => sameSender(other, sender)))];
};
const showHistoryLink = () => { el("historyBtn").hidden = !allLeft().length; };
const record = (state) => {
  const pending = store.get("pending", null);
  if (pending?.sessionId !== state.sessionId) return;
  const having = (outcome) => pending.senders.filter((sender) => state.results.some(({ id, outcome: is }) => id === sender.id && is === outcome));
  const sent = having("Request sent");
  if (sent.length) addLeft(sent);
  const senders = having("Not processed");
  store.set("pending", state.phase === "running" && senders.length ? { sessionId: state.sessionId, senders } : null);
  showHistoryLink();
};

const row = (tag, { id, label }) => {
  const item = document.createElement(tag);
  item.className = "row";
  const who = document.createElement("span");
  who.className = "who";
  who.textContent = label;
  if (id !== label && !id.startsWith("name:")) {
    const address = document.createElement("small");
    address.textContent = id;
    who.append(address);
  }
  item.append(who);
  return item;
};

// Rows are updated in place: rebuilding them every second would drop the focus
// and lose a click that lands on Keep during an update.
let resultRows = [];
const showResults = (results, running) => {
  if (resultRows.map(({ id }) => id).join("\n") !== results.map(({ id }) => id).join("\n")) {
    resultRows = results.map((result) => {
      const item = row("li", result);
      const outcome = document.createElement("span");
      outcome.className = "outcome";
      const keep = document.createElement("button");
      keep.type = "button";
      keep.textContent = "Keep";
      keep.setAttribute("aria-label", `Keep ${result.label}`);
      keep.addEventListener("click", async () => {
        try { show((await send("KEEP", { id: result.id }))?.state); }
        catch { say("Unsubie can’t reach the Gmail tab. Close that tab to stop."); }
      });
      item.append(outcome, keep);
      return { id: result.id, item, outcome, keep };
    });
    el("results").replaceChildren(...resultRows.map(({ item }) => item));
  }
  results.forEach((result, i) => {
    const { outcome, keep } = resultRows[i];
    const waiting = running && result.outcome === "Not processed";
    outcome.dataset.outcome = result.outcome;
    outcome.textContent = waiting ? "Waiting" : result.outcome;
    const focused = document.activeElement === keep;
    keep.hidden = !waiting;
    if (focused && !waiting) el("runTitle").focus();
  });
};

const show = (state, { allowNewSession = false } = {}) => {
  if (!state?.sessionId || !Number.isInteger(state.revision)) return;
  if (sessionId !== state.sessionId) {
    if (!allowNewSession) return;
    sessionId = state.sessionId;
    revision = -1;
  }
  // Runtime progress and sendMessage replies arrive independently. A fast
  // result can beat the acknowledgement from the same confirmation.
  if (state.revision < revision) return;
  revision = state.revision;
  if (!state.results) return;
  record(state);
  const running = state.phase === "running";
  const count = (outcome) => state.results.filter((result) => result.outcome === outcome).length;
  const sent = count("Request sent");
  const manual = count("Needs manual action");
  const total = state.results.length - count("Kept");
  const undo = running && state.undo > 0;
  el("runTitle").textContent = undo ? `Starting in ${state.undo}…` : running ? `Unsubscribing: ${sent + manual} of ${total}` : sent ? `${plural(sent, "request")} sent` : "No requests sent";
  el("progress").max = total || 1;
  el("progress").value = sent + manual;
  el("progress").hidden = !running;
  el("runNote").textContent = [
    undo ? "Nothing has been sent yet." : running ? "Keep this Gmail tab open." : state.phase === "stopped" ? state.message : "",
    !running && manual ? `${plural(manual, "sender")} can only be left on their own website. Open them from Gmail.` : "",
    !running && sent ? "It can take a few days for the emails to stop. Left one by mistake? Use Get a sender back, above." : "",
  ].filter(Boolean).join(" ");
  showResults(state.results, running);
  el("stopBtn").textContent = undo ? "Undo" : "Stop";
  el("stopBtn").hidden = !running;
  el("againBtn").hidden = running;
  say();
  goTo("run");
};

const boxes = () => [...el("senders").querySelectorAll("input")];
const listed = () => boxes().filter((box) => !box.closest(".row").hidden);
const sync = () => {
  chosen = boxes().filter((box) => box.checked).map((box) => box.value);
  const inView = listed();
  const ticked = inView.filter((box) => box.checked).length;
  el("all").checked = inView.length > 0 && ticked === inView.length;
  el("all").indeterminate = ticked > 0 && ticked < inView.length;
  el("allText").textContent = inView.length ? `All ${inView.length} shown` : "No sender matches your search";
  const over = chosen.length > MAX_SENDERS;
  el("reviewBtn").disabled = !chosen.length || over;
  el("reviewBtn").textContent = over ? `Pick ${MAX_SENDERS} or fewer at a time` : chosen.length ? `Review ${chosen.length} selected` : "Pick at least one";
};

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "UNSUBIE_PROGRESS" && sender.id === chrome.runtime.id && sender.tab?.id === tabId && sender.frameId === 0) show(message.state);
});

// Returns true once senders are on screen, or a message when there are none.
const load = async () => {
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: ["unsubscriber.js", "content.js"] });
  const response = await send("PREVIEW");
  if (response?.state?.phase === "running") return show(response.state, { allowNewSession: true }), true;
  if (!response?.token) return response?.message || "Unsubie couldn’t read this page. Nothing was sent.";
  sessionId = response.state.sessionId;
  revision = response.state.revision;
  token = response.token;
  entries = response.entries;
  el("senders").replaceChildren(...entries.map((entry) => {
    const item = row("label", entry);
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = entry.id;
    item.prepend(input);
    if (entry.count !== null && entry.count !== undefined) {
      const count = document.createElement("span");
      count.className = "count";
      count.textContent = `${entry.count} ${entry.count === "1" ? "email" : "emails"}`;
      item.append(count);
    }
    return item;
  }));
  el("filter").value = "";
  el("selectionTitle").textContent = `${plural(entries.length, "sender")} on this page`;
  sync();
  say();
  goTo("selection");
  el("filter").focus();
  return true;
};

// Gmail draws the list after the page opens, so give it a few tries.
const start = async (tab, tries) => {
  if (busy) return;
  busy = true;
  token = null;
  tabId = tab.id;
  el("openBtn").disabled = true;
  goTo("start");
  say("Loading your senders…");
  try {
    let result;
    for (let i = 0; i < tries; i++) {
      if (i) await wait(500);
      result = await load().catch(() => "Unsubie couldn’t reach Gmail. Reload the Gmail tab and try again.");
      if (result === true) return;
    }
    el("startTitle").textContent = "No senders to show yet";
    el("startText").textContent = result;
    el("openBtn").textContent = "Try again";
    say();
  } finally {
    busy = false;
    el("openBtn").disabled = false;
  }
};

el("openBtn").addEventListener("click", async () => {
  const tab = await activeTab();
  if (gmailTab(tab)) return start(tab, 10);
  const account = /^https:\/\/mail\.google\.com\/mail\/u\/(\d+)\//.exec(tab?.url || "");
  const url = `https://mail.google.com/mail/u/${account?.[1] ?? 0}/#sub`;
  if (!account) {
    // A new tab closes this popup, and Chrome gives access only after another click on the icon.
    await chrome.tabs.create({ url });
    return;
  }
  await chrome.tabs.update(tab.id, { url });
  await start(tab, 16);
});
el("againBtn").addEventListener("click", async () => {
  const tab = await activeTab();
  if (gmailTab(tab)) return start(tab, 4);
  el("startTitle").textContent = "Go back to your subscriptions";
  goTo("start");
});

el("filter").addEventListener("input", () => {
  const query = el("filter").value.trim().toLowerCase();
  for (const box of boxes()) box.closest(".row").hidden = !box.closest(".row").querySelector(".who").textContent.toLowerCase().includes(query);
  sync();
});
el("all").addEventListener("change", () => {
  for (const box of listed()) box.checked = el("all").checked;
  sync();
});
el("senders").addEventListener("change", sync);
el("reviewBtn").addEventListener("click", () => {
  if (!chosen.length || !token) return;
  el("reviewNames").replaceChildren(...chosen.map((id) => row("li", entries.find((entry) => entry.id === id))));
  el("reviewTitle").textContent = `Leave ${plural(chosen.length, "sender")}?`;
  el("confirmBtn").textContent = `Unsubscribe from ${chosen.length}`;
  goTo("review");
  el("reviewTitle").focus();
});
el("backBtn").addEventListener("click", () => {
  goTo("selection");
  el("reviewBtn").focus();
});
el("confirmBtn").addEventListener("click", async () => {
  if (!token || busy) return;
  busy = true;
  const approval = token;
  token = null;
  el("confirmBtn").disabled = true;
  const failed = (text) => {
    store.set("pending", null);
    showHistoryLink();
    el("startTitle").textContent = "Nothing was sent";
    el("startText").textContent = text;
    el("openBtn").textContent = "Load my senders again";
    goTo("start");
  };
  try {
    const tab = await activeTab();
    if (!gmailTab(tab) || tab.id !== tabId) return failed("You switched to another tab. Go back to Manage subscriptions first.");
    store.set("left", allLeft());
    const box = Number(/\/u\/(\d+)\//.exec(tab.url)?.[1] ?? 0);
    store.set("pending", { sessionId, senders: chosen.map((id) => ({ id, label: entries.find((entry) => entry.id === id).label, box, at: Date.now() })) });
    const response = await send("CONFIRM", { token: approval, ids: chosen });
    if (!response || response.message) return failed(response?.message || "Unsubie lost contact with Gmail.");
    show(response.state);
    el("runTitle").focus();
  } catch {
    el("startTitle").textContent = "Check Gmail first";
    el("startText").textContent = "Unsubie lost contact with the Gmail tab, so it can’t tell what was sent.";
    goTo("start");
  } finally {
    busy = false;
    el("confirmBtn").disabled = false;
  }
});

el("stopBtn").addEventListener("click", async () => {
  try { show((await send("STOP"))?.state); }
  catch { say("Unsubie can’t reach the Gmail tab. Close that tab to stop."); }
});

el("historyBtn").addEventListener("click", () => {
  if (el("history").hidden) behindHistory = steps.find((step) => !step.hidden)?.id ?? "start";
  el("left").replaceChildren(...allLeft().map((sender) => {
    const item = row("li", sender);
    const when = document.createElement("small");
    when.textContent = `${sender.unsure ? "Maybe left, check in Gmail" : "Left"} · ${new Date(sender.at).toLocaleDateString()}`;
    item.querySelector(".who").append(when);
    const find = document.createElement("button");
    find.type = "button";
    find.textContent = "Find emails";
    find.setAttribute("aria-label", `Find emails from ${sender.label}`);
    find.addEventListener("click", () => {
      const from = sender.id.startsWith("name:") ? `"${sender.label.replaceAll('"', "")}"` : sender.id;
      chrome.tabs.create({ url: `https://mail.google.com/mail/u/${sender.box}/#search/${encodeURIComponent(`in:anywhere from:${from}`)}` });
    });
    item.append(find);
    return item;
  }));
  showStep("history");
  el("historyTitle").focus();
});
el("closeBtn").addEventListener("click", () => {
  showStep(behindHistory);
  el("historyBtn").focus();
});
el("clearBtn").addEventListener("click", () => {
  store.set("left", null);
  store.set("pending", null);
  showHistoryLink();
  showStep(behindHistory);
});

(async () => {
  showHistoryLink();
  const tab = await activeTab();
  if (!gmailTab(tab)) return;
  tabId = tab.id;
  // A batch keeps going when the popup closes, so show it again first.
  const response = await send("STATUS").catch(() => null);
  if (response?.state?.phase === "running" || response?.state?.results) return show(response.state, { allowNewSession: true });
  await start(tab, 4);
})();
