import { describe, expect, it, vi } from "vitest";
import { loadScript } from "./dom.js";
import { A, B, fixture } from "./selection-fixture.js";

function bridge(options) {
  const f = fixture(options);
  let listener;
  let latest;
  f.win.chrome = { runtime: {
    id: "unsubie",
    onMessage: { addListener: (callback) => { listener = callback; } },
    sendMessage: async (message) => { latest = message.state; },
  } };
  // Seconds pass at once, so the 10-second undo wait does not slow the tests.
  f.win.setTimeout = (callback) => setImmediate(callback);
  loadScript(f.win, "content.js");
  const send = (action, payload = {}, sender = { id: "unsubie" }) => {
    let result;
    listener({ action, ...payload }, sender, (data) => { result = data; });
    return result;
  };
  return { ...f, send, latest: () => latest };
}

describe("one-use selection approval", () => {
  it.each(["START", "CONFIRM"])("rejects %s without an issued preview", (action) => {
    const { send, log } = bridge();
    expect(send(action, { ids: [A] })?.state.phase).not.toBe("running");
    expect(log).toEqual([]);
  });

  it.each([{ ids: [] }, { ids: [A, A] }, { ids: ["foreign@example.com"] }])("rejects invalid selections %j", ({ ids }) => {
    const { send, log } = bridge();
    const { token } = send("PREVIEW");
    expect(send("CONFIRM", { token, ids }).message).toBeTruthy();
    expect(log).toEqual([]);
  });

  it("rejects an outdated preview token", () => {
    const { send, log } = bridge();
    const { token } = send("PREVIEW");
    send("PREVIEW");
    expect(send("CONFIRM", { token, ids: [A] }).message).toBeTruthy();
    expect(log).toEqual([]);
  });

  it("rejects requests from an injected tab or a different extension", () => {
    const { send } = bridge();
    expect(send("PREVIEW", {}, { id: "other" })).toBeUndefined();
    expect(send("PREVIEW", {}, { id: "unsubie", tab: { id: 2 } })).toBeUndefined();
  });

  it("gives 10 seconds to undo, and Stop in that time sends nothing", async () => {
    const { send, log, latest } = bridge();
    const { token } = send("PREVIEW");
    expect(send("CONFIRM", { token, ids: [A, B] }).state.undo).toBe(10);
    expect(send("STOP").state).toMatchObject({ phase: "stopped", message: "Undone. Nothing was sent." });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(log).toEqual([]);
    expect(latest().phase).toBe("stopped");
  });

  it("leaves out a sender kept during the wait", async () => {
    const { send, log, latest } = bridge();
    const { token } = send("PREVIEW");
    send("CONFIRM", { token, ids: [A, B] });
    send("KEEP", { id: A });
    await vi.waitFor(() => expect(latest().phase).toBe("done"));
    expect(log).toEqual([["row", B], ["confirm", B]]);
  });

  it("runs a valid selection once; cannot reuse the token or double-start", async () => {
    const { send, log } = bridge();
    const { token } = send("PREVIEW");
    expect(send("CONFIRM", { token, ids: [B] }).state.phase).toBe("running");
    expect(send("CONFIRM", { token, ids: [A] }).message).toBeTruthy();
    await vi.waitFor(() => expect(log).toEqual([["row", B], ["confirm", B]]));
    expect(send("CONFIRM", { token, ids: [A] }).message).toBeTruthy();
  });
});
