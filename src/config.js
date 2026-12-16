// Policy config file support: copy policy.example.json to policy.json and
// edit caps/allowlist. Falls back to DEFAULT_POLICY when no file exists.
import { readFile } from "node:fs/promises";
import { DEFAULT_POLICY, validatePolicy } from "./policy.js";

export const DEFAULT_CONFIG_PATH =
  process.env.LUMENGUARD_POLICY || process.env.ORBITPAY_POLICY ||
  new URL("../policy.json", import.meta.url).pathname;

export async function loadPolicy(path = DEFAULT_CONFIG_PATH) {
  let raw;
  try {
    raw = await readFile(path, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return { ...DEFAULT_POLICY, allowlist: [] };
    throw new Error(`cannot read policy config at ${path}: ${e.message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`policy config at ${path} is not valid JSON`);
  }
  const policy = { ...DEFAULT_POLICY, ...parsed };
  const errors = validatePolicy(policy);
  if (errors.length) throw new Error(`invalid policy config: ${errors.join("; ")}`);
  return policy;
}
