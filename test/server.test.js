import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { server } from "../src/server.js";

let baseUrl;
before(async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const DEST = "G" + "A".repeat(55);
async function evaluate(payload) {
  const res = await fetch(`${baseUrl}/api/evaluate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { status: res.status, body: await res.json() };
}

test("health endpoint reports no keys held", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.keysHeld, false);
});

test("evaluate allows a valid invoice and derives the memo server-side", async () => {
  const { status, body } = await evaluate({
    invoice: { id: "inv-9", destination: DEST, amountXlm: 5, memo: "inv:forged" },
  });
  assert.equal(status, 200);
  assert.equal(body.allowed, true);
  assert.equal(body.memo, "inv:inv-9"); // caller-supplied memo is never trusted
});

test("evaluate denies over-cap and replayed invoices", async () => {
  const over = await evaluate({ invoice: { id: "inv-10", destination: DEST, amountXlm: 500 } });
  assert.equal(over.body.allowed, false);
  const replay = await evaluate({
    invoice: { id: "inv-9", destination: DEST, amountXlm: 5 },
    history: [{ id: "inv-9", amountXlm: 5, at: Date.now() }],
  });
  assert.equal(replay.body.allowed, false);
  assert.match(replay.body.reasons.join(" "), /replay/);
});

test("malformed requests get 400, not a crash", async () => {
  const res = await fetch(`${baseUrl}/api/evaluate`, { method: "POST", body: "{nope" });
  assert.equal(res.status, 400);
  const empty = await evaluate({});
  assert.equal(empty.status, 400);
});
