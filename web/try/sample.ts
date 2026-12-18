export {};

// Interaction preview using invented sender addresses. No extension API or network.
const get = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const form = get<HTMLFormElement>("sample-demo");
const choices = get("sample-choices");
const review = get<HTMLButtonElement>("sample-review");
const confirm = get("sample-confirmation");
const report = get("sample-report");
const run = get<HTMLButtonElement>("sample-run");
const stop = get<HTMLButtonElement>("sample-stop");
const status = get("sample-status");
const progress = get("sample-progress");
const addresses = get("sample-addresses");
const outcomes = get("sample-outcomes");
let selection: string[] = [];
let timer = 0;
const item = (text: string) => Object.assign(document.createElement("li"), { textContent: text });
const clearTimer = () => { window.clearInterval(timer); timer = 0; };

const sync = () => {
  selection = [...choices.querySelectorAll<HTMLInputElement>("input:checked")].map((input) => input.value);
  review.disabled = !selection.length;
  review.textContent = selection.length ? `Review ${selection.length} selected` : "Review selection";
  status.textContent = selection.length ? `${selection.length} selected.` : "Nothing is selected.";
};

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", sync);
form.addEventListener("reset", () => {
  clearTimer();
  choices.hidden = false;
  confirm.hidden = report.hidden = true;
  window.setTimeout(() => { sync(); choices.querySelector("input")?.focus(); }, 0);
});
review.addEventListener("click", () => {
  if (!selection.length) return;
  addresses.replaceChildren(...selection.map(item));
  run.textContent = `Simulate ${selection.length} ${selection.length === 1 ? "request" : "requests"}`;
  choices.hidden = true;
  confirm.hidden = false;
  get("sample-review-title").focus();
});
get("sample-back").addEventListener("click", () => {
  choices.hidden = false;
  confirm.hidden = true;
  review.focus();
});
run.addEventListener("click", () => {
  if (timer || !selection.length) return;
  confirm.hidden = true;
  report.hidden = false;
  stop.hidden = false;
  progress.textContent = "Running the simulation.";
  const batch = selection.map((id) => ({ id, node: item(`${id}: Not processed`) }));
  outcomes.replaceChildren(...batch.map(({ node }) => node));
  get("sample-report-title").focus();
  let next = 0;
  timer = window.setInterval(() => {
    const { id, node } = batch[next++];
    node.textContent = `${id}: ${id === "travel@example.com" ? "Needs manual action" : "Request sent (simulated)"}`;
    if (next === batch.length) {
      clearTimer();
      if (document.activeElement === stop) get("sample-report-title").focus();
      stop.hidden = true;
      progress.textContent = "Simulation finished. No real requests were sent.";
    }
  }, 450);
});
stop.addEventListener("click", () => {
  clearTimer();
  get("sample-report-title").focus();
  stop.hidden = true;
  progress.textContent = "Simulation stopped. Nothing was sent to Gmail.";
});
sync();
