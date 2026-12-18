import { createWindow, loadScript } from "./dom.js";

export const row = (name, id) => `<div role="listitem" data-address="${id}"><a href="#search/from%3A${encodeURIComponent(id)}"><span>${name}</span><span>${id}</span></a><button aria-label="Unsubscribe from ${name}">Unsubscribe</button></div>`;
export const A = "a@news.example", B = "b@news.example", C = "c@news.example";
export function fixture({ omitAddress = false, wrongAddress, manual = false, double = false, delay = false } = {}) {
  const win = createWindow({ body: `<a aria-label="Google Account: qa@example.com">Account</a><main><h2>Manage subscriptions</h2><div role="list">${row("Same News", A)}${row("Same News", B)}${row("Other", C)}</div></main>` });
  const doc = win.document;
  const log = [];
  const open = (id) => {
    const dialog = doc.createElement("div");
    dialog.setAttribute("role", "dialog");
    const title = doc.createElement("h3");
    title.textContent = `Unsubscribe from ${omitAddress ? "Same News" : wrongAddress || id}?`;
    const cancel = doc.createElement("button");
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => { log.push(["cancel", id]); dialog.remove(); });
    const action = doc.createElement(manual ? "a" : "button");
    action.textContent = manual ? "Go to website" : "Unsubscribe";
    if (manual) action.href = "https://news.example/";
    action.addEventListener("click", (event) => { event.preventDefault(); log.push([manual ? "website" : "confirm", id]); dialog.remove(); });
    dialog.append(title, cancel, action);
    doc.body.append(dialog);
    return dialog;
  };
  doc.querySelectorAll("[data-address] button").forEach((button) => button.addEventListener("click", () => {
    const id = button.parentNode.dataset.address;
    log.push(["row", id]);
    if (!delay) open(id);
    if (double) open(id);
  }));
  loadScript(win, "unsubscriber.js");
  const api = win.GmailUnsubscriber;
  const start = (ids, opts = {}) => {
    const { ref, entries } = api.preview(doc);
    return api.runSelection({ doc, location: win.location, ref,
      entries: ids.map((id) => entries.find((entry) => entry.id === id)), sleep: async () => {}, ...opts });
  };
  return { win, doc, log, api, start, open };
}
