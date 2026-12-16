import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_POLICY, evaluatePayment, invoiceMemo, validatePolicy, spentOnUtcDay,
} from "../src/policy.js";

const DEST = "G" + "A".repeat(55);
const base = { id: "inv-1", destination: DEST, amountXlm: 5, memo: "inv:inv-1" };

test("valid invoice within caps is allowed", () => {
  const v = evaluatePayment(DEFAULT_POLICY, base);
  assert.equal(v.allowed, true);
  assert.equal(v.remainingDailyXlm, 100);
});
test("over per-transaction cap is denied", () => {
  const v = evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: 500 });
  assert.equal(v.allowed, false);
  assert.match(v.reasons.join(" "), /per-transaction cap/);
});
test("daily cap counts earlier payments", () => {
  const history = [{ id: "earlier", amountXlm: 98, at: Date.now() }];
  const v = evaluatePayment(DEFAULT_POLICY, base, history);
  assert.equal(v.allowed, false);
  assert.match(v.reasons.join(" "), /daily cap/);
});
test("yesterday's payments do not count toward today's cap", () => {
  const history = [{ id: "old", amountXlm: 99, at: Date.now() - 86400e3 }];
  assert.equal(evaluatePayment(DEFAULT_POLICY, base, history).allowed, true);
  assert.equal(spentOnUtcDay(history), 0);
});
test("allowlist blocks unknown destination, allows listed one", () => {
  const blocked = { ...DEFAULT_POLICY, allowlist: ["G" + "B".repeat(55)] };
  assert.equal(evaluatePayment(blocked, base).allowed, false);
  const allowed = { ...DEFAULT_POLICY, allowlist: [DEST] };
  assert.equal(evaluatePayment(allowed, base).allowed, true);
});
test("expired invoice and bad destination are denied", () => {
  const v = evaluatePayment(DEFAULT_POLICY, {
    ...base, destination: "nope",
    expiresAt: new Date(Date.now() - 1000).toISOString(),
  });
  assert.equal(v.allowed, false);
  assert.ok(v.reasons.length >= 2);
});
test("invalid expiry date is denied, not silently ignored", () => {
  const v = evaluatePayment(DEFAULT_POLICY, { ...base, expiresAt: "not-a-date" });
  assert.equal(v.allowed, false);
  assert.match(v.reasons.join(" "), /not a valid date/);
});
test("missing memo is denied; memo binding is <=28 bytes", () => {
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, memo: "" }).allowed, false);
  assert.ok(new TextEncoder().encode(invoiceMemo({ id: "x".repeat(100) })).length <= 28);
});
test("memo naming a different invoice is denied", () => {
  const v = evaluatePayment(DEFAULT_POLICY, { ...base, memo: "inv:someone-else" });
  assert.equal(v.allowed, false);
  assert.match(v.reasons.join(" "), /memo must be/);
});
test("replay of an already-paid invoice id is denied", () => {
  const history = [{ id: "inv-1", amountXlm: 5, at: Date.now() - 3600e3 }];
  const v = evaluatePayment(DEFAULT_POLICY, base, history);
  assert.equal(v.allowed, false);
  assert.match(v.reasons.join(" "), /replay blocked/);
});
test("amount precision beyond stroops and non-positive amounts are denied", () => {
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: 0.12345678 }).allowed, false);
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: 0 }).allowed, false);
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: -5 }).allowed, false);
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: "abc" }).allowed, false);
  assert.equal(evaluatePayment(DEFAULT_POLICY, { ...base, amountXlm: 0.0000001 }).allowed, true);
});
test("invoice ids that cannot fit the memo are denied", () => {
  for (const id of ["x".repeat(25), "has space", "emoji-🚀", "-leading"]) {
    const inv = { ...base, id, memo: invoiceMemo({ id }) };
    assert.equal(evaluatePayment(DEFAULT_POLICY, inv).allowed, false, id);
  }
});
test("broken policy config is denied, not silently trusted", () => {
  assert.ok(validatePolicy({ ...DEFAULT_POLICY, perTxCapXlm: 0 }).length > 0);
  assert.ok(validatePolicy({ ...DEFAULT_POLICY, dailyCapXlm: 10 }).length > 0);
  assert.ok(validatePolicy({ ...DEFAULT_POLICY, allowlist: ["nope"] }).length > 0);
  const v = evaluatePayment({ ...DEFAULT_POLICY, perTxCapXlm: -1 }, base);
  assert.equal(v.allowed, false);
});
test("garbage invoice/history inputs do not throw", () => {
  assert.equal(evaluatePayment(DEFAULT_POLICY, null).allowed, false);
  assert.equal(evaluatePayment(DEFAULT_POLICY, base, "junk").allowed, true);
  assert.equal(evaluatePayment(null, base).allowed, false);
});
