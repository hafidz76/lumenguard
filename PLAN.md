# Plan — Stellar Hacks: Full Orbit

Deadline: **29 Dec 2026 20:00 UTC = 30 Dec 2026 03:00 WIB**. Submit by
28 Dec WIB, never on deadline night.

## Verified rules (checked 16 Dec 2026)

- Open theme, no required tech: anything that runs on Stellar testnet/mainnet.
- Pool $10,000 in XLM, top 10 paid: $3,000 / $2,000 / $1,250 / $1,000 / $750 /
  $400 x5. Paid in XLM at market rate on payment day; one prize per project;
  if fewer than 10 eligible projects, remaining prizes are not awarded.
- Submission needs: public open-source repo (GitHub/GitLab/Bitbucket) with
  clear README, something running on Stellar with contract IDs or tx hashes,
  clear run instructions. Video optional. Only work done during the hackathon
  (14-29 Dec) is scored.
- Judging: working product 30, innovation 25, market fit 25, code quality 20.
- Eligibility VERIFIED 16 Dec 2026 on the official DoraHacks rules page
  (last updated 9 Dec 2026): solo/team, 18+ and age of majority. Excluded
  countries are Cuba, Iran, North Korea, Syria, Russian-controlled regions
  of Ukraine, and other comprehensively US-sanctioned places. Indonesia is
  NOT excluded. Other gates: not on sanctions/restricted-party lists, crypto
  receipt/holding must be legal for the entrant, not SDF/Stellar Hacks
  staff/judge/family. Eligibility must hold at entry and at payout.
- Winners: payee passes ID + selfie check (Didit) and sends W-9/W-8BEN
  within 14 days. For Noah that means W-8BEN as a non-US person.

## Product: LumenGuard

Renamed 16 Dec from OrbitPay Guard (Noah approved): AgentPay, AgentSpend,
and OrbitPay names are already crowded in agent payments, so the product
and repo are now LumenGuard / lumenguard. Legacy ORBITPAY_* env vars still
work as fallbacks.

Spending guardrails for AI agents paying on Stellar: invoice proposal ->
deterministic policy (per-tx cap, daily cap, allowlist, memo binding, expiry)
-> testnet settlement -> independent receipt verification. Fits the agent
payments angle of the 2026 mixtape; honest testnet scope.

Status 16 Dec (later, Noah approved product): build steps for 17-20 Dec done
early. Persistent history + CLI pay/evaluate/verify/history, policy config
file with allowlist, hardened policy (replay protection, memo binding,
stroop precision, UTC daily window, config validation), Horizon error
translation + timeouts/retries, UI with five scenarios, 23/23 tests pass,
submission draft in SUBMISSION.md. Fresh demo verified end-to-end
(tx 9bcac22d...525a, ledger 6282818). Note: Horizon ingestion lag made the
demo take ~2 minutes; retries handle it, README warns judges.

## Day-by-day

- **17 Dec** — Noah: create DoraHacks account, register for the hackathon,
  confirm Indonesia eligibility on official rules. Cosmo: persistent history
  file for daily cap + CLI `pay` command reading secret from env.
- **18 Dec** — Issued-asset support (testnet USDC-style asset) or allowlist
  config file; polish UI copy; screenshot for submission.
- **19-20 Dec** — Hardening: error paths (unfunded destination, Horizon
  timeout), more tests, README examples with real outputs.
- **16 Dec** — Noah approved name LumenGuard and early push; public repo live: https://github.com/hafidz76/lumenguard
  Fresh clone test: `npm install && npm test && npm run demo`.
- **22-23 Dec** — Optional 60-90s demo video (screen recording of demo run).
  Submission draft text written and reviewed.
- **24-27 Dec** — Buffer. Only fixes; watch participant count.
- **28 Dec WIB** — Submit on DoraHacks. Verify submission page shows repo,
  tx hash, description. Screenshot proof.
- **29 Dec 20:00 UTC** — Deadline. Nothing left to do.
- **If winner** — Noah does Didit ID+selfie and W-8BEN within 14 days;
  prize arrives in XLM; decide sell/hold then, not now.

## Submission checklist

- [x] DoraHacks account + hackathon registration (Noah, 16 Dec 2026)
- [x] Eligibility confirmed on official rules page 16 Dec 2026: Indonesia not excluded
- [x] Public GitHub repo pushed (16 Dec, hafidz76/lumenguard), README accurate (LICENSE MIT already present, secret scan clean 16 Dec)
- [x] Fresh-clone run verified (install + test 23/23, 16 Dec 2026)
- [x] Testnet tx hash(es) in README and submission draft
- [x] Screenshots in README (docs/screenshots/, 16 Dec 2026); optional demo video still open
- [x] Submission text draft (SUBMISSION.md); repo URL filled in
- [ ] Submitted before 28 Dec WIB; proof screenshot saved

## Noah must do himself

1. DoraHacks account + registration (his identity, his account).
2. ~~Approve repo name and the GitHub push.~~ Done 16 Dec.
3. If winning: Didit ID/selfie check and W-8BEN form, provide XLM payout
   address. Cosmo never handles ID documents or tax forms.

## Risks / honest odds

- ~18 participants at last check, but fields grow near deadlines; top-10 paid
  still means a real chance, not a guarantee.
- XLM price can move between winning and payout.
- Judges clone and run: if `npm run demo` breaks (Friendbot/Horizon outage),
  working-product points suffer. Mitigation: tests need no network, README
  carries a pre-verified tx hash.
