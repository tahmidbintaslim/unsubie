import { describe, expect, it } from "vitest";
import { A, B, C, fixture, row } from "./selection-fixture.js";

describe("selected-sender unsubscribe", () => {
  it("uses distinct addresses even when senders have the same name", async () => {
    const { start, log } = fixture();
    const state = await start([B]).done;
    expect(log).toEqual([["row", B], ["confirm", B]]);
    expect(state.results.map(({ outcome }) => outcome)).toEqual(["Request sent"]);
  });

  it("never follows a website option", async () => {
    const { start, log } = fixture({ manual: true });
    const { results } = await start([A]).done;
    expect(log).toEqual([["row", A], ["cancel", A]]);
    expect(results[0].outcome).toBe("Needs manual action");
  });

  it.each([{ wrongAddress: B }, { omitAddress: true }, { double: true }, { delay: true }])("stops on an unverified confirmation: %j", async (options) => {
    const { start, log } = fixture(options);
    const state = await start([A, C]).done;
    expect(log).toEqual([["row", A]]);
    expect(state.phase).toBe("stopped");
    expect(state.results.every(({ outcome }) => outcome === "Not processed")).toBe(true);
  });

  it("stops before a click if an unrelated dialog is already open", async () => {
    const { api, doc, win, open, log } = fixture();
    const { ref, entries } = api.preview(doc);
    open(B);
    const result = await api.runSelection({ doc, location: win.location, ref, entries }).done;
    expect(result.phase).toBe("stopped");
    expect(log).toEqual([]);
  });

  it("stops on an account switch while waiting for a dialog", async () => {
    const { win, open, start, log } = fixture({ delay: true });
    const result = await start([A, C], { sleep: async () => {
      win.history.replaceState({}, "", "/mail/u/1/#sub");
      open(A);
    } }).done;
    expect(result.phase).toBe("stopped");
    expect(log).toEqual([["row", A]]);
  });

  it("stops if the visible account changes in place", async () => {
    const { doc, start, open, log } = fixture({ delay: true });
    const result = await start([A], { sleep: async () => {
      doc.querySelector("a").setAttribute("aria-label", "Google Account: other@example.com");
      open(A);
    } }).done;
    expect(result.phase).toBe("stopped");
    expect(log).toEqual([["row", A]]);
  });

  it("does not click a late confirmation after Stop", async () => {
    const { start, open, log } = fixture({ delay: true });
    let resume;
    const run = start([A, B], { sleep: () => new Promise((resolve) => { resume = resolve; }) });
    run.stop();
    open(A);
    resume();
    await run.done;
    expect(log).toEqual([["row", A]]);
  });

  it("doesn't advance after a cancellation during the first Gmail click", async () => {
    const { start, doc, log } = fixture();
    let release;
    const run = start([A, B], { sleep: () => new Promise((resolve) => { release = resolve; }) });
    // The first await yields before confirmation, even if opening was synchronous.
    run.stop();
    await run.done;
    expect(release).toBeUndefined();
    expect(doc.querySelector('[role="dialog"]')).toBeTruthy();
    expect(log).toEqual([["row", A]]);
  });

  it("ignores ambiguous rows and unsupported pages", () => {
    const { api, doc, win } = fixture();
    doc.querySelector('[role="list"]').insertAdjacentHTML("beforeend", row("Same News", B));
    expect(api.preview(doc).entries.map(({ id }) => id)).toEqual([A, C]);
    win.location.hash = "#sub/message-id";
    expect(api.preview(doc).entries).toBeUndefined();
  });
});
