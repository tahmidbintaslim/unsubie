import { describe, expect, it, vi } from "vitest";
import { createWindow, readRepoFile, loadScript } from "./dom.js";
const A = "one@news.example", B = "keep@news.example";

const setup = async () => {
  const url = "https://mail.google.com/mail/u/0/#sub";
  const win = createWindow({ body: readRepoFile("popup.html").split("<body>")[1].split("</body>")[0] });
  let active = 1;
  let onProgress;
  let confirmReply = () => ({ state: { phase: "running", message: "Sending", sessionId: "fixture", revision: 1 } });
  const send = vi.fn(async (_tab, message) => message.action === "PREVIEW"
    ? { token: "preview", state: { phase: "idle", message: "Ready", sessionId: "fixture", revision: 0 }, entries: [{ id: A, label: "<a>Sender One</a>" }, { id: B, label: "Sender Two" }] }
    : message.action === "CONFIRM" ? confirmReply() : undefined);
  win.chrome = {
    tabs: { query: async () => [{ id: active, url }], sendMessage: send },
    scripting: { executeScript: async () => {} },
    runtime: { id: "unsubie", onMessage: { addListener(listener) { onProgress = listener; } } },
  };
  loadScript(win, "unsubscriber.js");
  loadScript(win, "popup.js");
  await new Promise((resolve) => setImmediate(resolve));
  win.document.getElementById("loadBtn").click();
  await new Promise((resolve) => setImmediate(resolve));
  return { doc: win.document, win, send, setConfirmReply: (handler) => { confirmReply = handler; }, progress: (state) => onProgress({ type: "UNSUBIE_PROGRESS", state }, { id: "unsubie", tab: { id: 1 }, frameId: 0 }), switchTab: () => { active = 2; } };
};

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
    expect(doc.querySelector("#confirmBtn").textContent).toBe("Send 1 unsubscribe request");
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
    expect(doc.querySelector("#status").textContent).toBe("Finished");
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
    expect(doc.querySelector("#status").textContent).toMatch(/tab changed/);
  });
});
