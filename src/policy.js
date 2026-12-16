// Pure spending-policy engine. No network, no keys: fully unit-testable.
// An AI agent proposes a payment; the policy decides allow/deny with reasons.

export const DEFAULT_POLICY = Object.freeze({
  perTxCapXlm: 25,
  dailyCapXlm: 100,
  allowlist: [], // empty = any destination allowed (demo); set to lock down
  requireMemo: true,
  maxMemoBytes: 28, // Stellar text memo limit
});

const PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const INVOICE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$/; // fits memo "inv:<id>" in 28 bytes

export function isValidPublicKey(value) {
  return typeof value === "string" && PUBLIC_KEY_RE.test(value);
}

// Stellar amounts carry at most 7 decimal places (1 stroop = 1e-7 XLM).
function hasValidPrecision(amount) {
  if (!Number.isFinite(amount)) return false;
  return Math.abs(amount * 1e7 - Math.round(amount * 1e7)) < 1e-6;
}

export function validatePolicy(policy) {
  const errors = [];
  if (!policy || typeof policy !== "object") return ["policy must be an object"];
  for (const key of ["perTxCapXlm", "dailyCapXlm"]) {
    if (!(Number(policy[key]) > 0)) errors.push(`${key} must be > 0`);
  }
  if (Number(policy.dailyCapXlm) < Number(policy.perTxCapXlm))
    errors.push("dailyCapXlm must be >= perTxCapXlm");
  if (!Array.isArray(policy.allowlist)) errors.push("allowlist must be an array");
  else
    for (const entry of policy.allowlist)
      if (!isValidPublicKey(entry))
        errors.push(`allowlist entry is not a Stellar public key: ${entry}`);
  return errors;
}

export function validateInvoice(inv, now = Date.now()) {
  const errors = [];
  if (!inv || typeof inv !== "object") return ["invoice must be an object"];
  if (!isValidPublicKey(inv.destination))
    errors.push("destination must be a Stellar public key (G...)");
  const amount = Number(inv.amountXlm);
  if (!(amount > 0)) errors.push("amountXlm must be > 0");
  else if (amount > 1e9) errors.push("amountXlm unrealistically large");
  else if (!hasValidPrecision(amount))
    errors.push("amountXlm supports at most 7 decimal places (stroop precision)");
  if (!inv.id || typeof inv.id !== "string") errors.push("invoice id required");
  else if (!INVOICE_ID_RE.test(inv.id))
    errors.push("invoice id must be 1-24 chars of [A-Za-z0-9._-] so the memo can bind it");
  if (inv.expiresAt) {
    const t = Date.parse(inv.expiresAt);
    if (Number.isNaN(t)) errors.push("expiresAt is not a valid date");
    else if (t <= now) errors.push("invoice expired");
  }
  return errors;
}

// Memo binds the on-chain payment to the invoice so a receipt can be matched
// without trusting the payer's word. Keep <= 28 bytes.
export function invoiceMemo(invoice) {
  return `inv:${invoice.id}`.slice(0, 28);
}

// history: [{id, amountXlm, at: epochMs}] of already-approved payments.
// Daily window is the UTC calendar day, so verdicts do not depend on the
// timezone of whoever runs the guard.
export function spentOnUtcDay(history, now = Date.now()) {
  const d = new Date(now);
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return history
    .filter((h) => Number(h.at) >= dayStart && Number(h.at) < dayStart + 86400e3)
    .reduce((s, h) => s + (Number(h.amountXlm) || 0), 0);
}

export function evaluatePayment(policy, invoice, history = [], now = Date.now()) {
  const reasons = [...validatePolicy(policy), ...validateInvoice(invoice, now)];
  const amount = Number(invoice?.amountXlm);
  const safeHistory = Array.isArray(history) ? history : [];

  if (policy?.requireMemo && !invoice?.memo)
    reasons.push("memo required (binds payment to invoice id)");
  if (invoice?.memo) {
    if (new TextEncoder().encode(invoice.memo).length > (policy?.maxMemoBytes ?? 28))
      reasons.push(`memo exceeds ${policy?.maxMemoBytes ?? 28} bytes`);
    // The memo must name this invoice, otherwise receipts cannot be matched.
    if (invoice?.id && invoice.memo !== invoiceMemo(invoice))
      reasons.push(`memo must be "${invoiceMemo(invoice)}" to bind this invoice`);
  }
  if (amount > Number(policy?.perTxCapXlm))
    reasons.push(`amount ${amount} XLM exceeds per-transaction cap ${policy.perTxCapXlm} XLM`);
  if (Array.isArray(policy?.allowlist) && policy.allowlist.length &&
      !policy.allowlist.includes(invoice?.destination))
    reasons.push("destination not in allowlist");

  // Replay protection: an invoice id that already settled must never pay twice.
  if (invoice?.id && safeHistory.some((h) => h.id === invoice.id))
    reasons.push(`invoice id "${invoice.id}" already paid (replay blocked)`);

  const spentToday = spentOnUtcDay(safeHistory, now);
  if (spentToday + amount > Number(policy?.dailyCapXlm))
    reasons.push(
      `daily cap exceeded: spent ${spentToday} + ${amount} > ${policy.dailyCapXlm} XLM (UTC day)`
    );

  return {
    allowed: reasons.length === 0,
    reasons,
    spentToday,
    remainingDailyXlm: Math.max(0, Number(policy?.dailyCapXlm) - spentToday),
  };
}
