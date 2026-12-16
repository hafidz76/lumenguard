// Persistent payment history so the daily cap and replay protection survive
// restarts. Plain JSON file, atomic replace on write. No secrets stored here.
import { readFile, writeFile, rename } from "node:fs/promises";

export const DEFAULT_HISTORY_PATH =
  process.env.LUMENGUARD_HISTORY || process.env.ORBITPAY_HISTORY ||
  new URL("../history.json", import.meta.url).pathname;

export async function loadHistory(path = DEFAULT_HISTORY_PATH) {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(parsed)) throw new Error("history file is not a JSON array");
    return parsed.filter(
      (h) => h && typeof h.id === "string" && Number(h.amountXlm) > 0 && Number(h.at) > 0
    );
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw new Error(`cannot read history at ${path}: ${e.message}`);
  }
}

export async function recordPayment(entry, path = DEFAULT_HISTORY_PATH) {
  const history = await loadHistory(path);
  if (history.some((h) => h.id === entry.id))
    throw new Error(`invoice id "${entry.id}" already in history (replay blocked)`);
  history.push({
    id: entry.id,
    destination: entry.destination,
    amountXlm: Number(entry.amountXlm),
    hash: entry.hash ?? null,
    at: entry.at ?? Date.now(),
  });
  const tmp = `${path}.tmp`;
  await writeFile(tmp, JSON.stringify(history, null, 2) + "\n");
  await rename(tmp, path);
  return history;
}
