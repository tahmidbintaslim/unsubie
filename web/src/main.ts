const here = location.pathname.replace(/(index)?\.html$/, "").replace(/\/$/, "");
for (const link of document.querySelectorAll<HTMLAnchorElement>(".site-head nav a")) {
  if (here && link.pathname.replace(/\/$/, "") === here) link.setAttribute("aria-current", "page");
}
const toc = document.querySelector<HTMLDetailsElement>(".toc");
if (toc && matchMedia("(min-width: 900px)").matches) toc.open = true;
