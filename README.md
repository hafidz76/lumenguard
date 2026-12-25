# LumenGuard

Spending guardrails for AI agents that pay on Stellar.

An AI agent with a wallet is useful; an AI agent with an *unbounded* wallet is
a liability. LumenGuard puts a deterministic policy between the agent's
intent and the signature:

1. The agent proposes an **invoice** (destination, amount, id, expiry).
2. A pure, unit-tested **policy engine** judges it: per-transaction cap, daily
   cap (UTC day, counting earlier payments from persistent history),
   destination allowlist, required memo binding, expiry, address/amount
   validity, and **replay protection** (a settled invoice id never pays
   twice). Denied proposals never reach a key.
3. Approved invoices settle as a Stellar payment whose **memo binds the
   transaction to the invoice id** (`inv:<id>`).
4. Anyone can **verify the receipt** independently from Horizon: success,
   memo, destination, and amount must all match the invoice.

Built for **Stellar Hacks: Full Orbit** (DoraHacks), testnet only. No mainnet
claims: amounts are testnet XLM from Friendbot.

## Why this shape

Agent-payment guardrails can also be built as on-chain vaults, smart
accounts, or hosted approval backends. LumenGuard is intentionally the
smallest auditable layer instead: a pure, zero-dependency policy engine an
operator can read in one sitting, classic Stellar payments bound to invoices
by memo, and receipts anyone can verify from Horizon without trusting our
UI or a server. No account, no backend, no contract deployment — clone,
`npm test`, `npm run demo`, and every claim in this README is checkable in
minutes. The trade-off is explicit: enforcement lives in the payer's
process today, with Soroban smart-account delegation as the roadmap so caps
eventually hold on-chain too.

## See it

The policy-check UI (holds no keys, cannot sign) with five one-click
scenarios:

![LumenGuard policy-check UI](docs/screenshots/main.png)

A valid 5 XLM invoice inside every cap is the only one allowed:

![Valid invoice allowed](docs/screenshots/valid-allowed.png)

A greedy agent proposing 500 XLM is denied before any key is touched:

![Greedy 500 XLM proposal denied](docs/screenshots/greedy-denied.png)

## Who it is for

- People giving AI agents a small operating wallet (bounties, API credits,
  micro-purchases) who want hard caps instead of trust.
- Small merchants/freelancers who want invoice payments they can match to a
  job without trusting a screenshot.

## Run it

Requires Node.js >= 18.

```bash
npm install
npm test        # 23 tests: policy, history, config, server. No network.
npm run demo    # end-to-end on Stellar testnet (Friendbot-funded)
npm start       # policy-check UI at http://localhost:4173 (holds no keys)
```

`npm run demo` creates throwaway agent + merchant testnet accounts, shows an
over-cap proposal being denied, pays a valid 5 XLM invoice, and verifies the
receipt from Horizon. Horizon ingestion can lag after Friendbot funding, so a
run may take a minute; account loads retry with backoff.

The UI ships five one-click scenarios: valid invoice, greedy agent,
unknown destination vs allowlist, daily cap nearly spent, and replay of a
paid invoice.

## CLI

The agent secret comes from the environment only — never as a CLI argument,
where it would leak into shell history and process listings.

```bash
# Judge only; exit code 2 when denied, no key touched
node src/cli.js evaluate --id inv-1 --to G... --amount 5

# Judge, settle on testnet, record history, verify receipt
LUMENGUARD_SECRET=S... node src/cli.js pay --id inv-1 --to G... --amount 5

# Independently verify any settled invoice
node src/cli.js verify <txHash> --id inv-1 --to G... --amount 5

node src/cli.js history
```

Policy comes from `policy.json` when present (copy `policy.example.json` and
edit caps/allowlist), otherwise defaults: 25 XLM per transaction, 100 XLM per
UTC day, memo required. Payment history persists in `history.json`
(override with `LUMENGUARD_HISTORY`), which is what makes the daily cap and
replay protection survive restarts. Both files are git-ignored.

## Verified testnet transactions

Latest demo run (22 Dec 2026, the run shown in the demo video):

- Hash: `8005bf0719e8d158e2dc87115d8db7cd0e15d22be51bc0100cc69d564cbc2f8b`
- Ledger: 6376961
- Explorer: https://stellar.expert/explorer/testnet/tx/8005bf0719e8d158e2dc87115d8db7cd0e15d22be51bc0100cc69d564cbc2f8b
- 5 XLM payment settled after a 500 XLM attempt was denied pre-signing by the
  guardrails; Horizon-verified.

Earlier demo run (16 Dec 2026):

- Hash: `9bcac22d26b713c57e609e942739486cf226dcad38b5cb3f4d88a2ab9ac1525a`
- Ledger: 6282818
- Explorer: https://stellar.expert/explorer/testnet/tx/9bcac22d26b713c57e609e942739486cf226dcad38b5cb3f4d88a2ab9ac1525a
- 5 XLM payment, receipt verification: successful, memo, destination, and
  amount all match.

First prototype run: hash
`975535c52c2ffe41a14e1509a80f3489b2d43027322184921b0ab77610403659`,
ledger 6282751, memo `inv:demo-001`.

## Design notes / honest scope

- `src/policy.js` — pure policy engine, zero dependencies, fully tested.
  Amounts are validated to stroop precision (7 decimals); invoice ids are
  constrained so the memo can always bind them; a broken policy config is
  denied, never silently trusted.
- `src/history.js` / `src/config.js` — persistent history (atomic writes,
  corrupt file fails loudly instead of resetting the cap) and policy config.
- `src/stellar.js` — Horizon testnet payment + receipt verification via
  `@stellar/stellar-sdk`. Unfunded destinations are caught before submission;
  Horizon errors are translated into actionable messages; requests time out
  and account loads retry. Secret keys are only ever passed by the CLI/demo;
  the web UI never sees a key and cannot sign, and the server derives the
  memo itself instead of trusting the caller.
- `src/server.js` — zero-dependency demo server for policy evaluation.
- Not yet: issued-asset (e.g. USDC) support, Soroban smart-account
  delegation, multi-signer approval flow, mainnet mode. These are roadmap,
  not claims.

## License

MIT
