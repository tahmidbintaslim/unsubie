import { UnverifiedRequest, type LogEntry } from "../lib/executor";

const LOG_CAP = 5000;

// Do not mistake an opaque HTTP response for a confirmed request.
export async function post(url: string, signal?: AbortSignal): Promise<void> {
  const target = new URL(url);
  if (target.protocol !== "https:" || target.username || target.password) throw new Error("Invalid request target");
  const timeout = AbortSignal.timeout(15000);
  try {
    const response = await fetch(target, {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if (!response.ok) throw new UnverifiedRequest();
  } catch {
    throw new UnverifiedRequest();
  }
}

export async function appendLog(entry: LogEntry): Promise<void> {
  const { log } = await chrome.storage.local.get("log");
  const next = [...((log as LogEntry[] | undefined) ?? []), entry].slice(-LOG_CAP);
  await chrome.storage.local.set({ log: next });
}

export async function sweptSenders(): Promise<Set<string>> {
  const { log } = await chrome.storage.local.get("log");
  return new Set(((log as LogEntry[] | undefined) ?? []).filter((e) => e.ok && e.method === "mailto").map((e) => e.sender.toLowerCase()));
}
