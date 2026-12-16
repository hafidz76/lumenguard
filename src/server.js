// Zero-dependency demo server: serves the UI and a policy-check API.
// It never holds keys and never signs; execution stays in the CLI/demo.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { DEFAULT_POLICY, evaluatePayment, invoiceMemo } from "./policy.js";

const port = process.env.PORT || 4173;
const html = await readFile(new URL("../public/index.html", import.meta.url));
const MAX_BODY_BYTES = 64 * 1024;

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

export const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/api/health") {
    return sendJson(res, 200, { ok: true, service: "lumenguard", keysHeld: false });
  }
  if (req.method === "POST" && req.url === "/api/evaluate") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > MAX_BODY_BYTES)
        return sendJson(res, 413, { error: "request body too large" });
    }
    try {
      const { invoice, policy, history } = JSON.parse(body);
      if (!invoice || typeof invoice !== "object")
        return sendJson(res, 400, { error: "invoice object required" });
      const merged = { ...DEFAULT_POLICY, ...(policy ?? {}) };
      // Memo is derived from the invoice id, never trusted from the caller.
      invoice.memo = invoice.id ? invoiceMemo(invoice) : undefined;
      return sendJson(res, 200, {
        ...evaluatePayment(merged, invoice, Array.isArray(history) ? history : []),
        memo: invoice.memo ?? null,
      });
    } catch (e) {
      return sendJson(res, 400, { error: `invalid request: ${e.message ?? e}` });
    }
  }
  if (req.method !== "GET") return sendJson(res, 405, { error: "method not allowed" });
  res.writeHead(200, { "content-type": "text/html" });
  res.end(html);
});

if (process.argv[1] === new URL(import.meta.url).pathname) {
  server.listen(port, () => console.log(`LumenGuard UI: http://localhost:${port}`));
}
