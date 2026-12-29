import { describe, expect, it, vi } from "vitest";
import { createWindow, readRepoFile, loadScript } from "./dom.js";
const A = "one@news.example", B = "keep@news.example";

const PAGE = "https://mail.google.com/mail/u/0/#sub";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const ready = { phase: "idle", message: "Ready", sessionId: "fixture", revision: 0 };
const list = { token: "preview", state: ready, entries: [{ id: A, label: "<a>Sender One</a>", count: "10-20" }, { id: B, label: "Sender Two", count: null }] };

const setup = async ({ url = PAGE, status, preview = list } = {}) => {
  const win = createWindow({ body: readRepoFile("popup.html").split("<body>")[1].split("</body>")[0] });
  const tab = { id: 1, url };
  let onProgress;
  let confirmReply = () => ({ state: { phase: "running", message: "Sending", sessionId: "fixture", revision: 1 } });
  const send = vi.fn(async (_tab, { action }) => ({ PREVIEW: preview, CONFIRM: action === "CONFIRM" && confirmReply(), STATUS: status && { state: status } })[action]);
  const update = vi.fn(async (_id, next) => { tab.url = next.url; });
  const create = vi.fn(async () => {});
  win.chrome = {
    tabs: { query: async () => [tab], sendMessage: send, update, create },
    scripting: { executeScript: async () => {} },
    runtime: { id: "unsubie", onMessage: { addListener(listener) { onProgress = listener; } } },
  };
  loadScript(win, "unsubscriber.js");
  loadScript(win, "popup.js");
  await tick();
  return { doc: win.document, win, send, update, create, setConfirmReply: (handler) => { confirmReply = handler; }, progress: (state) => onProgress({ type: "UNSUBIE_PROGRESS", state }, { id: "unsubie", tab: { id: 1 }, frameId: 0 }), switchTab: () => { tab.id = 2; } };
};
const shownStep = (doc) => [...doc.querySelectorAll("section")].filter((step) => !step.hidden).map((step) => step.id);

describe("extension popup selection", () => {
  it("has no default selection or HTML injection and sends no request before review", async () => {
    const { doc, send } = await setup();
    expect(doc.querySelectorAll("#senders input:checked")).toHaveLength(0);
    expect(doc.querySelector("#reviewBtn").disabled).toBe(true);
    expect(doc.querySelector("#senders a")).toBeNull();
    expect(send.mock.calls.some(([, m]) => m.action === "CONFIRM")).toBe(false);
  });

  it("only confirms the address that was checked, after review", async () => {
    const { doc, send } = await setup();
    doc.querySelector("#senders input").click();
    doc.querySelector("#reviewBtn").click();
    expect(doc.querySelector("#reviewNames").textContent).toContain(A);
    expect(doc.querySelector("#reviewNames").textContent).not.toContain(B);
    expect(send.mock.calls.some(([, m]) => m.action === "CONFIRM")).toBe(false);
    expect(doc.querySelector("#confirmBtn").textContent).toBe("Unsubscribe from 1");
    doc.querySelector("#confirmBtn").click();
    await new Promise((resolve) => setImmediate(resolve));
    expect(send).toHaveBeenLastCalledWith(1, { action: "CONFIRM", token: "preview", ids: [A] }, { frameId: 0 });
  });

  it("keeps a completed result when the slower confirmation reply says running", async () => {
    const { doc, progress, setConfirmReply } = await setup();
    setConfirmReply(async () => {
      progress({ phase: "done", sessionId: "fixture", revision: 3, message: "Finished",
        results: [{ id: A, label: "Sender One", outcome: "Request sent" }] });
      return { state: { phase: "running", sessionId: "fixture", revision: 1, message: "Sending" } };
    });
    doc.querySelector("#senders input").click();
    doc.querySelector("#reviewBtn").click();
    doc.querySelector("#confirmBtn").click();
    await new Promise((resolve) => setImmediate(resolve));
    expect(doc.querySelector("#runTitle").textContent).toBe("1 request sent");
    expect(doc.querySelector("#results").textContent).toContain("Request sent");
    expect(doc.querySelector("#stopBtn").hidden).toBe(true);
  });
  it("will not send approval if the active tab changes", async () => {
    const { doc, send, switchTab } = await setup();
    doc.querySelector("#senders input").click();
    doc.querySelector("#reviewBtn").click();
    switchTab();
    doc.querySelector("#confirmBtn").click();
    await new Promise((resolve) => setImmediate(resolve));
    expect(send.mock.calls.some(([, m]) => m.action === "CONFIRM")).toBe(false);
    expect(doc.querySelector("#startText").textContent).toMatch(/another tab/);
  });

  it("opens Manage subscriptions in the same Gmail account, then lists senders", async () => {
    const { doc, update, create } = await setup({ url: "https://mail.google.com/mail/u/2/?ogbl#inbox" });
    expect(shownStep(doc)).toEqual(["start"]);
    doc.querySelector("#openBtn").click();
    await tick();
    expect(update).toHaveBeenCalledWith(1, { url: "https://mail.google.com/mail/u/2/#sub" });
    expect(create).not.toHaveBeenCalled();
    expect(shownStep(doc)).toEqual(["selection"]);
  });

  it("opens a new tab when the current one is not Gmail", async () => {
    const { doc, update, create } = await setup({ url: "https://example.com/" });
    doc.querySelector("#openBtn").click();
    await tick();
    expect(create).toHaveBeenCalledWith({ url: "https://mail.google.com/mail/u/0/#sub" });
    expect(update).not.toHaveBeenCalled();
  });

  it("shows a batch that is still going when it is reopened", async () => {
    const { doc, send } = await setup({ status: { phase: "running", sessionId: "fixture", revision: 4, message: "", results: [{ id: A, label: "One", outcome: "Request sent" }, { id: B, label: "Two", outcome: "Not processed" }] } });
    expect(shownStep(doc)).toEqual(["run"]);
    expect(doc.querySelector("#runTitle").textContent).toBe("Unsubscribing: 1 of 2");
    expect(doc.querySelector("#results").textContent).toContain("Waiting");
    expect(send.mock.calls.some(([, m]) => m.action === "PREVIEW")).toBe(false);
  });

  it("ticks only the senders the search shows", async () => {
    const { doc, win } = await setup();
    const filter = doc.querySelector("#filter");
    filter.value = "two";
    filter.dispatchEvent(new win.Event("input"));
    doc.querySelector("#all").click();
    expect([...doc.querySelectorAll("#senders input:checked")].map((box) => box.value)).toEqual([B]);
    filter.value = "";
    filter.dispatchEvent(new win.Event("input"));
    expect(doc.querySelector("#all").indeterminate).toBe(true);
  });

  it("will not review more than 50 at once", async () => {
    const entries = Array.from({ length: 51 }, (_, i) => ({ id: `s${i}@news.example`, label: `S${i}`, count: null }));
    const { doc } = await setup({ preview: { ...list, entries } });
    doc.querySelector("#all").click();
    expect(doc.querySelector("#reviewBtn").disabled).toBe(true);
    doc.querySelector("#senders input").click();
    expect(doc.querySelector("#reviewBtn").disabled).toBe(false);
  });
});
