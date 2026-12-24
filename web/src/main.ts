const here = location.pathname.replace(/(index)?\.html$/, "").replace(/\/$/, "");
for (const link of document.querySelectorAll<HTMLAnchorElement>(".site-head nav a")) {
  if (here && link.pathname.replace(/\/$/, "") === here) link.setAttribute("aria-current", "page");
}
const toc = document.querySelector<HTMLDetailsElement>(".toc");
if (toc && matchMedia("(min-width: 900px)").matches) toc.open = true;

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
