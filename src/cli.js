#!/usr/bin/env node
// LumenGuard CLI. The agent's secret comes from the environment only
// (LUMENGUARD_SECRET); it is never accepted as a command-line argument, where
// it would leak into shell history and process listings.
//
//   LUMENGUARD_SECRET=S... node src/cli.js pay --id inv-1 --to G... --amount 5
//   node src/cli.js evaluate --id inv-1 --to G... --amount 5
//   node src/cli.js verify <txHash> --id inv-1 --to G... --amount 5
//   node src/cli.js history
import { evaluatePayment, invoiceMemo } from "./policy.js";
import { loadPolicy } from "./config.js";
import { loadHistory, recordPayment } from "./history.js";
import { payInvoice, verifyReceipt } from "./stellar.js";

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = {};
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith("--")) opts[rest[i].slice(2)] = rest[++i];
    else positional.push(rest[i]);
  }
  return { command, opts, positional };
}

function invoiceFrom(opts) {
  const invoice = {
    id: opts.id,
    destination: opts.to,
    amountXlm: Number(opts.amount),
    expiresAt: opts.expires,
  };
  invoice.memo = invoice.id ? invoiceMemo(invoice) : undefined;
  return invoice;
}

const USAGE = `Usage:
  node src/cli.js evaluate --id <id> --to <G...> --amount <xlm> [--expires <ISO>]
  LUMENGUARD_SECRET=S... node src/cli.js pay --id <id> --to <G...> --amount <xlm>
  node src/cli.js verify <txHash> --id <id> --to <G...> --amount <xlm>
  node src/cli.js history
Policy: policy.json if present (see policy.example.json), else defaults.
History: history.json (override with LUMENGUARD_HISTORY). Testnet only.`;

const { command, opts, positional } = parseArgs(process.argv.slice(2));

try {
  if (command === "history") {
    console.log(JSON.stringify(await loadHistory(), null, 2));
  } else if (command === "evaluate" || command === "pay") {
    const [policy, history] = await Promise.all([loadPolicy(), loadHistory()]);
    const invoice = invoiceFrom(opts);
    const verdict = evaluatePayment(policy, invoice, history);
    console.log("Policy verdict:", JSON.stringify(verdict, null, 2));
    if (!verdict.allowed) process.exit(2); // denied: no key is ever touched
    if (command === "pay") {
      // ORBITPAY_SECRET kept as a legacy fallback from the pre-rename name.
      const secret = process.env.LUMENGUARD_SECRET || process.env.ORBITPAY_SECRET;
      if (!secret) {
        console.error("LUMENGUARD_SECRET env var required for pay (testnet secret, S...)");
        process.exit(1);
      }
      const receipt = await payInvoice({ secret, invoice });
      await recordPayment({ ...invoice, hash: receipt.hash });
      console.log("Paid on Stellar testnet:", JSON.stringify(receipt, null, 2));
      console.log("Receipt verification:",
        JSON.stringify(await verifyReceipt(receipt.hash, invoice), null, 2));
    }
  } else if (command === "verify") {
    const [hash] = positional;
    if (!hash) throw new Error("verify needs a transaction hash");
    console.log(JSON.stringify(await verifyReceipt(hash, invoiceFrom(opts)), null, 2));
  } else {
    console.log(USAGE);
    process.exit(command ? 1 : 0);
  }
} catch (e) {
  console.error("Error:", e.message ?? e);
  process.exit(1);
}
