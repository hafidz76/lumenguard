# Submission draft — Stellar Hacks: Full Orbit (DoraHacks)

Draft only. Noah submits himself before 28 Dec WIB; deadline
29 Dec 2026 20:00 UTC. Repo pushed 16 Dec 2026: https://github.com/hafidz76/lumenguard

## Project name

LumenGuard

## One-liner

Deterministic spending guardrails for AI agents paying on Stellar: policy
judges every invoice before any key signs, settlement binds to the invoice
via memo, and receipts verify independently from Horizon.

## Problem

AI agents are getting wallets — for bounties, API credits, micro-purchases.
An unbounded agent wallet is a liability: one hallucinated or manipulated
instruction can drain it. Wallet-level trust is the wrong primitive; owners
need hard, auditable caps.

## What we built

- **Policy engine** (pure, zero-dependency, 23 tests, no network): per-
  transaction cap, daily cap over a UTC day counting persistent history,
  destination allowlist, required memo binding (`inv:<id>`), invoice expiry,
  stroop-precision amount validation, and replay protection — a settled
  invoice id can never pay twice. Denied proposals never reach a key, and
  every denial carries human-readable reasons.
- **Settlement** on Stellar testnet via Horizon: unfunded destinations are
  caught before submission, Horizon errors are translated, account loads
  retry through ingestion lag.
- **Independent receipt verification**: anyone can check success, memo,
  destination, and amount against the invoice — no trusting screenshots.
- **CLI** (`evaluate` / `pay` / `verify` / `history`): secret only from the
  environment, never a CLI argument; policy from a config file; history
  persists across restarts so caps and replay protection hold.
- **Demo UI** with five one-click scenarios (valid, greedy agent, allowlist
  block, daily cap, replay). The UI holds no keys and cannot sign; the
  server derives the memo itself instead of trusting the caller.

## Proof it runs

- `npm test` — 23/23 pass, no network needed.
- `npm run demo` — end-to-end on testnet: 500 XLM proposal denied by policy,
  5 XLM invoice settled and verified.
- Verified tx: `9bcac22d26b713c57e609e942739486cf226dcad38b5cb3f4d88a2ab9ac1525a`
  (ledger 6282818)
  https://stellar.expert/explorer/testnet/tx/9bcac22d26b713c57e609e942739486cf226dcad38b5cb3f4d88a2ab9ac1525a
- First prototype tx:
  `975535c52c2ffe41a14e1509a80f3489b2d43027322184921b0ab77610403659`
  (ledger 6282751, memo `inv:demo-001`)
- Repo: https://github.com/hafidz76/lumenguard

## Why this shape

Guardrails can also be on-chain vaults, smart accounts, or hosted approval
backends. LumenGuard is deliberately the smallest auditable layer: a pure,
zero-dependency policy engine readable in one sitting, classic payments
bound to invoices by memo, and receipts verifiable from Horizon without
trusting our UI or any server. No account, backend, or contract deployment —
clone, `npm test`, `npm run demo`, and every claim is checkable in minutes
(`AGENTS.md` is the judge quickstart). The trade-off is stated plainly:
enforcement is process-level today; Soroban delegation is the roadmap.

## Who it is for

Anyone giving an AI agent a small operating wallet who wants hard caps
instead of trust, and merchants/freelancers who want invoice payments they
can match to a job cryptographically.

## Honest limitations

Testnet only; native XLM only (no issued assets yet); policy enforcement is
in the payer's process, not on-chain — the roadmap is Soroban smart-account
delegation so caps hold even if the agent process is compromised. No
mainnet mode, no custody claims.

## Roadmap

Issued-asset (USDC-style) support, Soroban smart-account policy delegation,
multi-signer approval for over-cap invoices, merchant-side invoice issuance
links.
