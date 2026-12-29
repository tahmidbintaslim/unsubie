import { describe, expect, it } from "vitest";
import { createWindow, loadScript } from "./dom.js";
import { A, B, C, fixture, row } from "./selection-fixture.js";

const POLL = 100; // The wait between looks for Gmail's dialog.
const tick = () => new Promise((resolve) => setImmediate(resolve));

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
    const result = await start([A, C], { sleep: async (ms) => {
      if (ms !== POLL) return;
      win.history.replaceState({}, "", "/mail/u/1/#sub");
      open(A);
    } }).done;
    expect(result.phase).toBe("stopped");
    expect(log).toEqual([["row", A]]);
  });

  it("stops if the visible account changes in place", async () => {
    const { doc, start, open, log } = fixture({ delay: true });
    const result = await start([A], { sleep: async (ms) => {
      if (ms !== POLL) return;
      doc.querySelector("a").setAttribute("aria-label", "Google Account: other@example.com");
      open(A);
    } }).done;
    expect(result.phase).toBe("stopped");
    expect(log).toEqual([["row", A]]);
  });

  it("does not click a late confirmation after Stop", async () => {
    const { start, open, log } = fixture({ delay: true });
    let resume;
    const run = start([A, B], { sleep: (ms) => ms === POLL ? new Promise((resolve) => { resume = resolve; }) : undefined });
    await tick();
    run.stop();
    open(A);
    resume();
    await run.done;
    expect(log).toEqual([["row", A]]);
  });

  it("clicks nothing when stopped before the first row", async () => {
    const { start, log } = fixture();
    const run = start([A, B]);
    run.stop();
    expect((await run.done).phase).toBe("stopped");
    expect(log).toEqual([]);
  });

  it("waits before the first request, and Undo in that time sends nothing", async () => {
    const { start, log } = fixture();
    const seen = [];
    const run = start([A, B], { undoSeconds: 3, sleep: async () => {}, onProgress: ({ undo }) => { seen.push(undo); if (undo === 2) run.stop(); } });
    const state = await run.done;
    expect(seen.slice(0, 2)).toEqual([3, 2]);
    expect(log).toEqual([]);
    expect(state).toMatchObject({ phase: "stopped", undo: 0, message: "Undone. Nothing was sent." });
  });

  it("starts by itself when the undo time runs out", async () => {
    const { start, log } = fixture();
    await start([A], { undoSeconds: 3 }).done;
    expect(log).toEqual([["row", A], ["confirm", A]]);
  });

  it("keeps a sender the user changed their mind about, and goes on with the rest", async () => {
    const { start, log } = fixture();
    const run = start([A, B, C]);
    run.keep(B);
    const state = await run.done;
    expect(log.map(([, id]) => id)).toEqual([A, A, C, C]);
    expect(state.phase).toBe("done");
    expect(state.results[1].outcome).toBe("Kept");
  });

  it("cancels Gmail's box when the sender is kept while the box is opening", async () => {
    const { start, open, log } = fixture({ delay: true });
    const run = start([A], { sleep: async (ms) => { if (ms === POLL && !log.some(([what]) => what === "cancel")) { run.keep(A); open(A); } } });
    const state = await run.done;
    expect(log).toEqual([["row", A], ["cancel", A]]);
    expect(state).toMatchObject({ phase: "done", results: [{ outcome: "Kept" }] });
  });

  it("cannot keep a sender whose request was already sent", async () => {
    const { start } = fixture();
    const run = start([A]);
    await run.done;
    run.keep(A);
    expect(run.getState().results[0].outcome).toBe("Request sent");
  });

  it("does not start the next sender after Stop", async () => {
    const { start, log } = fixture();
    const run = start([A, B], { sleep: async (ms) => { if (ms === 600) run.stop(); } });
    await run.done;
    expect(log).toEqual([["row", A], ["confirm", A]]);
  });

  it("ignores ambiguous rows and unsupported pages", () => {
    const { api, doc, win } = fixture();
    doc.querySelector('[role="list"]').insertAdjacentHTML("beforeend", row("Same News", B));
    expect(api.preview(doc).entries.map(({ id }) => id)).toEqual([A, C]);
    win.location.hash = "#sub/message-id";
    expect(api.preview(doc).entries).toBeUndefined();
  });
});

// Guessed Gmail shapes. The live table and dialog below were seen on a real inbox.
describe("other shapes of the page", () => {
  const plainRow = (name, id = "", count = "") => `<li><a href="#sub_m/x"><span>${name}</span><span>${id}</span><span>${count}</span><button>Unsubscribe</button></a></li>`;
  const page = (rows, dialog, { path = "?tab=rm&ogbl", lang = "en" } = {}) => {
    const win = createWindow({ url: `https://mail.google.com/mail/u/0/${path}#sub`, body: `<div role="main"><ul>${rows.join("")}</ul></div>` });
    const doc = win.document;
    doc.documentElement.lang = lang;
    const log = [];
    doc.querySelectorAll("li button").forEach((button) => button.addEventListener("click", () => {
      const name = button.closest("li").querySelector("span").textContent;
      log.push(`row ${name}`);
      const holder = doc.createElement("div");
      holder.innerHTML = dialog(name);
      holder.querySelectorAll("button").forEach((action) => action.addEventListener("click", () => { log.push(action.textContent); holder.remove(); }));
      holder.addEventListener("keydown", (event) => { if (event.key === "Escape") { log.push("Escape"); holder.remove(); } });
      doc.body.append(holder);
    }));
    doc.addEventListener("click", (event) => { if (!event.defaultPrevented && event.target.closest("a")) log.push("followed the row link"); });
    loadScript(win, "unsubscriber.js");
    const api = win.GmailUnsubscriber;
    const run = (id) => {
      const { ref, entries } = api.preview(doc);
      return api.runSelection({ doc, location: win.location, ref, entries: entries.filter((entry) => entry.id === id), sleep: async () => {} }).done;
    };
    return { api, doc, log, run };
  };
  const ask = (name) => `<div role="dialog"><h3>Unsubscribe from ${name}?</h3><button>Cancel</button><button>Unsubscribe</button></div>`;

  // The shape of the live page on 29 Dec 2026, with invented senders: a table row, an
  // avatar letter, a zero-size icon button beside the text button, and a count range.
  it("reads the live Gmail table", () => {
    const live = (name, id, count) => `<tr role="row" aria-label="Sender details"><td role="gridcell"><span>${name[0]}</span></td><td role="gridcell">${name}</td><td role="gridcell">${id}</td><td role="gridcell">${count} recently</td><td role="gridcell"><div data-email="${id}"><span><button role="button" aria-label="Unsubscribe" hidden></button><div role="tooltip" aria-hidden="true">Unsubscribe</div></span><span><button role="button" aria-label="Unsubscribe"><span>Unsubscribe</span></button><div role="tooltip" aria-hidden="true">Unsubscribe</div></span></div></td></tr>`;
    const { api, doc } = page([`<table role="grid"><tbody>${live("Shop", A, "20+ emails")}${live("News", B, "10-20 emails")}${live("8 Hours", C, "10 or fewer emails")}</tbody></table>`]);
    expect(api.preview(doc).entries).toEqual([{ id: A, label: "Shop", count: "20+" }, { id: B, label: "News", count: "10-20" }, { id: C, label: "8 Hours", count: "10 or fewer" }]);
  });

  // Gmail's confirmation on 29 Dec 2026: an alertdialog that names the sender and address.
  it("confirms in the live Gmail dialog", async () => {
    const live = (name) => `<div role="alertdialog" aria-modal="true" aria-labelledby="t"><h2 id="t"><span>Unsubscribe</span></h2><div><div>Do you want to stop getting messages from all mailing lists from ${name} (${name === "Shop" ? A : B})?<a href="#">Learn more</a></div></div><div><div><button data-mdc-dialog-action="cancel"><span></span><span>Cancel</span></button></div><div><button data-mdc-dialog-action="ok"><span></span><span>Unsubscribe</span></button></div></div></div>`;
    const { run, log } = page([plainRow("Shop", A), plainRow("News", B)], live);
    expect(await run(A)).toMatchObject({ phase: "done", results: [{ outcome: "Request sent" }] });
    expect(log).toEqual(["row Shop", "Unsubscribe"]);
  });

  it("reads a list opened with Gmail's usual query string, with email counts", () => {
    const { api, doc } = page([plainRow("Shop", A, "1,204 emails"), plainRow("News", B)], ask);
    expect(api.preview(doc).entries).toEqual([{ id: A, label: "Shop", count: "1,204" }, { id: B, label: "News", count: null }]);
  });

  it("presses a button inside the row's link without opening the messages", async () => {
    const { run, log } = page([plainRow("Shop", A), plainRow("News", B)], ask);
    expect((await run(B)).results[0].outcome).toBe("Request sent");
    expect(log).toEqual(["row News", "Unsubscribe"]);
  });

  it.each([
    ["no role", (name) => `<div><div><p>Unsubscribe from ${name}?</p><div><button>Cancel</button><button>Unsubscribe</button></div></div></div>`],
    ["only Gmail's class", (name) => `<div class="Kj-JD"><p>${name}</p><button>Cancel</button><button>Unsubscribe</button></div>`],
  ])("finds a dialog with %s", async (_, dialog) => {
    const { run, log } = page([plainRow("Shop", A), plainRow("News", B)], dialog);
    expect((await run(A)).phase).toBe("done");
    expect(log).toEqual(["row Shop", "Unsubscribe"]);
  });

  it("lists rows that show only a name", async () => {
    const { run, log } = page([plainRow("Shop"), plainRow("News")], ask);
    expect((await run("name:Shop")).phase).toBe("done");
    expect(log).toEqual(["row Shop", "Unsubscribe"]);
  });

  it("does not take a dialog about a longer or shorter name", async () => {
    const rows = [plainRow("Shop", A), plainRow("Shop Outlet", B)];
    for (const [id, other] of [[A, "Shop Outlet"], [A, "Shopping News"], [B, "Shop"]]) {
      const { run, log } = page(rows, () => ask(other));
      expect((await run(id)).phase).toBe("stopped");
      expect(log).toHaveLength(1);
    }
  });

  it("still leaves a sender whose name starts another sender's name", async () => {
    const { run, log } = page([plainRow("Shop", A), plainRow("Shop Outlet", B)], ask);
    expect((await run(A)).phase).toBe("done");
    expect((await run(B)).phase).toBe("done");
    expect(log).toEqual(["row Shop", "Unsubscribe", "row Shop Outlet", "Unsubscribe"]);
  });

  it("never blocks a sender or opens its website", async () => {
    const { run, log } = page([plainRow("Shop", A)], (name) => `<div role="dialog"><h3>${name}</h3><button>Go to website</button><button>Block instead</button></div>`);
    expect((await run(A)).results[0].outcome).toBe("Needs manual action");
    expect(log).toEqual(["row Shop", "Escape"]);
  });

  it("skips a row with two addresses", () => {
    const { api, doc } = page([plainRow("Shop", `${A} ${B}`), plainRow("News", C)], ask);
    expect(api.preview(doc).entries.map(({ id }) => id)).toEqual([C]);
  });

  it("says why a list in another language is empty", () => {
    const { api, doc } = page([], ask, { lang: "bn" });
    expect(api.preview(doc).message).toMatch(/English/);
  });
});
