# Judge quickstart

LumenGuard is a deterministic, invoice-bound spending guardrail for AI
agents paying on Stellar testnet. It is deliberately small: a pure policy
engine, a CLI, a keyless demo UI, and Horizon receipt verification. There is
no hosted backend, vault contract, or account to create.

## Run it (Node.js >= 18)

```bash
npm install
npm test        # 23 tests, no network, no secrets
npm start       # keyless policy-check UI at http://localhost:4173
npm run demo    # testnet end-to-end: 500 XLM denied, 5 XLM paid + verified
```

`npm run demo` creates throwaway Friendbot-funded testnet accounts, so no
environment variables or secrets are needed. Horizon ingestion can lag after
funding; account loads retry with backoff, so a run may take about a minute.

## What to check

- In the UI, run the five scenarios: only the valid 5 XLM invoice is
  ALLOWED. The greedy 500 XLM proposal, unknown destination, nearly-spent
  daily cap, and replayed invoice are each DENIED with a human-readable
  reason, before any key is touched.
- `node src/cli.js evaluate --id inv-1 --to G... --amount 5` judges an
  invoice without signing; denied proposals exit with code 2.
- Receipts verify independently from Horizon: success, memo (`inv:<id>`),
  destination, and amount must all match the invoice. A verified example tx
  is linked in the README.

## Map

- `src/policy.js` — pure, zero-dependency policy engine (caps, allowlist,
  memo binding, expiry, stroop precision, replay protection).
- `src/history.js`, `src/config.js` — persistent payment history and policy
  config, so caps and replay protection survive restarts; corrupt state
  fails loudly instead of resetting limits.
- `src/stellar.js` — Horizon testnet settlement and receipt verification.
- `src/cli.js` — `evaluate` / `pay` / `verify` / `history`; the agent secret
  comes from the environment only, never a CLI argument.
- `src/server.js` + `public/` — demo UI; holds no keys and cannot sign.

## Honest scope

Testnet only, native XLM only. Enforcement is in the payer's process, not
on-chain; Soroban smart-account delegation is the roadmap, not a claim.
