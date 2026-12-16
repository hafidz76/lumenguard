import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadHistory, recordPayment } from "../src/history.js";
import { loadPolicy } from "../src/config.js";
import { DEFAULT_POLICY } from "../src/policy.js";

async function tempPath(name) {
  const dir = await mkdtemp(join(tmpdir(), "lumenguard-"));
  return join(dir, name);
}

test("missing history file loads as empty", async () => {
  assert.deepEqual(await loadHistory(await tempPath("history.json")), []);
});

test("recorded payments persist and replay is blocked", async () => {
  const path = await tempPath("history.json");
  await recordPayment({ id: "inv-1", destination: "G" + "A".repeat(55), amountXlm: 5, hash: "abc" }, path);
  const history = await loadHistory(path);
  assert.equal(history.length, 1);
  assert.equal(history[0].hash, "abc");
  await assert.rejects(
    recordPayment({ id: "inv-1", amountXlm: 5 }, path), /replay blocked/);
});

test("corrupt history file fails loudly instead of resetting the cap", async () => {
  const path = await tempPath("history.json");
  await writeFile(path, "{not json");
  await assert.rejects(loadHistory(path), /cannot read history/);
});

test("missing policy file falls back to defaults", async () => {
  const policy = await loadPolicy(await tempPath("policy.json"));
  assert.equal(policy.perTxCapXlm, DEFAULT_POLICY.perTxCapXlm);
  assert.deepEqual(policy.allowlist, []);
});

test("policy file overrides caps and allowlist; invalid file is rejected", async () => {
  const path = await tempPath("policy.json");
  const dest = "G" + "A".repeat(55);
  await writeFile(path, JSON.stringify({ perTxCapXlm: 10, dailyCapXlm: 40, allowlist: [dest] }));
  const policy = await loadPolicy(path);
  assert.equal(policy.perTxCapXlm, 10);
  assert.deepEqual(policy.allowlist, [dest]);

  await writeFile(path, JSON.stringify({ perTxCapXlm: -5 }));
  await assert.rejects(loadPolicy(path), /invalid policy config/);
});
