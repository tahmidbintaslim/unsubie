// Shared by every page. All content is plain HTML; this file adds the hero's
// working mini-demo and, when motion is allowed, scroll reveals.

const here = location.pathname.replace(/(index)?\.html$/, "").replace(/\/$/, "");
for (const a of document.querySelectorAll<HTMLAnchorElement>(".site-head nav a")) {
  const href = (a.getAttribute("href") ?? "").replace(/\/$/, "");
  if (here && href === here) a.setAttribute("aria-current", "page");
}

// The help page's contents list starts open where it sits beside the text.
const toc = document.querySelector<HTMLDetailsElement>("details.toc");
if (toc && matchMedia("(min-width: 900px)").matches) toc.open = true;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The hero demo: a pretend subscriptions list the visitor can sweep. Works without GSAP.
const stage = document.getElementById("sweep");
if (stage) {
  const rows = [...stage.querySelectorAll<HTMLLIElement>(".after .rows li")];
  const start = stage.querySelector<HTMLButtonElement>(".start")!;
  const reset = stage.querySelector<HTMLButtonElement>(".stop")!;
  const out = stage.querySelector("output")!;
  let timer = 0;
  let touched = false;

  const paint = (done: number, running: boolean, note: string, stopLabel = "Reset") => {
    rows.forEach((li, n) => {
      li.classList.toggle("is-gone", n < done);
      li.classList.toggle("is-now", running && n === done);
      li.querySelector(".pill")!.textContent = n < done ? "Unsubscribed" : running && n === done ? "Unsubscribing" : "Unsubscribe";
    });
    out.textContent = note;
    reset.textContent = stopLabel;
    start.disabled = stopLabel !== "Reset";
  };

  // Like the real extension: a countdown you can undo, then one sender at a time.
  const run = () => {
    clearInterval(timer);
    let wait = 3; // shortcut: the real countdown is 10 seconds, too long to watch here
    let done = 0;
    const tick = () => {
      if (wait > 0) return paint(0, false, `Starting in ${wait--}`, "Undo");
      const finished = done >= rows.length;
      paint(done, !finished, finished ? `Done: ${done} requests sent` : `Sent ${done} of ${rows.length}`, finished ? "Reset" : "Stop");
      if (finished) clearInterval(timer);
      done += 1;
    };
    tick();
    timer = window.setInterval(tick, 800);
  };

  start.addEventListener("click", () => ((touched = true), run()));
  reset.addEventListener("click", () => {
    touched = true;
    clearInterval(timer);
    const undone = reset.textContent === "Undo";
    paint(0, false, undone ? "Undone. Nothing was sent." : "Ready");
  });
  // Show it once by itself so the page explains the product before anyone clicks.
  if (!reducedMotion) setTimeout(() => touched || run(), 1400);
}

// Install: the pretend extensions page acts out the three steps once. The plain HTML shows the finished state.
const install = document.querySelector<HTMLElement>(".install-grid");
if (install && !reducedMotion) {
  const ext = install.querySelector<HTMLElement>(".ext")!;
  const steps = install.querySelectorAll(".install-steps li");
  const show = (n: number) => {
    ext.dataset.step = String(n);
    steps.forEach((li, i) => li.classList.toggle("is-on", i === n - 1));
  };
  new IntersectionObserver(([entry], watcher) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    [1, 2, 3].forEach((n) => setTimeout(show, (n - 1) * 1800, n));
    setTimeout(() => steps.forEach((li) => li.classList.remove("is-on")), 6000);
  }, { threshold: 0.6 }).observe(ext);
}
for (const button of document.querySelectorAll<HTMLButtonElement>(".copy")) {
  if (!navigator.clipboard) break;
  button.hidden = false;
  button.addEventListener("click", async () => {
    await navigator.clipboard.writeText(button.dataset.copy!).then(() => (button.textContent = "Copied"), () => (button.textContent = "Copy it by hand"));
  });
}

const share = document.querySelector<HTMLButtonElement>(".share");
if (share && (navigator.share || navigator.clipboard)) {
  share.hidden = false;
  share.addEventListener("click", async () => {
    const url = location.origin + "/#install";
    // Closing the share sheet rejects too, so a failure changes nothing on screen.
    if (navigator.share) await navigator.share({ title: "Install Unsubie", url }).catch(() => {});
    else await navigator.clipboard.writeText(url).then(() => (share.textContent = "Link copied"), () => {});
  });
}

// The header follows the reader once the page has moved.
const onScroll = () => document.documentElement.classList.toggle("scrolled", scrollY > 24);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

async function reveal() {
  const targets = document.querySelectorAll<HTMLElement>(".steps li, .compare table, .plan, .finale");
  if (!targets.length && !document.querySelector(".screen")) return;
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
  gsap.registerPlugin(ScrollTrigger);
  for (const el of targets) {
    // Anything already on screen stays put; only content below the fold animates in.
    if (el.getBoundingClientRect().top < innerHeight * 0.9) continue;
    el.classList.add("will-reveal");
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
      onComplete: () => el.classList.remove("will-reveal"),
    });
  }
  for (const scene of document.querySelectorAll(".screen")) {
    gsap.from(scene.querySelector(".show > *"), { y: 48, opacity: 0, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: scene, start: "top 80%", once: true } });
  }
}

if (!reducedMotion) requestAnimationFrame(() => setTimeout(reveal, 0));

// Error monitoring (Sentry) and analytics (Clarity): production builds only, and only when
// their env var is set (see web/.env.example). Website only; the extension sends nothing.
const { PROD, VITE_SENTRY_DSN, VITE_CLARITY_PROJECT_ID } = import.meta.env;
if (PROD && VITE_SENTRY_DSN) {
  import("@sentry/browser").then((Sentry) =>
    Sentry.init({
      dsn: VITE_SENTRY_DSN,
      // SDK v11 collects everything unless told otherwise (it replaced sendDefaultPii): collect no personal data.
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
      integrations: [Sentry.browserTracingIntegration(), Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] })],
      tracesSampleRate: 0.1,
    }),
  );
}
if (PROD && VITE_CLARITY_PROJECT_ID) {
  const load = () => import("@microsoft/clarity").then(({ default: Clarity }) => Clarity.init(VITE_CLARITY_PROJECT_ID));
  "requestIdleCallback" in window ? requestIdleCallback(load) : addEventListener("load", load);
}
