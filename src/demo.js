// End-to-end testnet demo: agent proposes, policy judges, Stellar settles.
// Creates throwaway testnet accounts funded by Friendbot. No real funds.
import { Keypair } from "@stellar/stellar-sdk";
import { DEFAULT_POLICY, evaluatePayment, invoiceMemo } from "./policy.js";
import { fundTestnetAccount, payInvoice, verifyReceipt } from "./stellar.js";

const agent = Keypair.random();   // the AI agent's wallet
const merchant = Keypair.random(); // who gets paid
const invoiceId = `demo-${Date.now().toString(36)}`;
console.log("LumenGuard demo (Stellar testnet, Friendbot funds only)");
console.log("Agent   :", agent.publicKey());
console.log("Merchant:", merchant.publicKey());

console.log("\nFunding both accounts via Friendbot (testnet)...");
await fundTestnetAccount(agent.publicKey());
await fundTestnetAccount(merchant.publicKey());

const invoice = {
  id: invoiceId,
  destination: merchant.publicKey(),
  amountXlm: 5,
  memo: invoiceMemo({ id: invoiceId }),
  expiresAt: new Date(Date.now() + 3600e3).toISOString(),
};

// 1) A greedy/over-cap proposal must be denied before any signing happens.
const greedy = { ...invoice, id: "demo-greedy", amountXlm: 500,
  memo: invoiceMemo({ id: "demo-greedy" }) };
console.log("\n[1] Over-cap proposal (500 XLM, cap 25):");
console.log(JSON.stringify(evaluatePayment(DEFAULT_POLICY, greedy), null, 2));

// 2) The legitimate invoice passes policy, then settles on testnet.
const verdict = evaluatePayment(DEFAULT_POLICY, invoice);
console.log("\n[2] Legitimate invoice verdict:");
console.log(JSON.stringify(verdict, null, 2));
if (!verdict.allowed) process.exit(1);

const receipt = await payInvoice({ secret: agent.secret(), invoice });
console.log("\n[3] Paid on Stellar testnet:");
console.log(JSON.stringify(receipt, null, 2));

const verification = await verifyReceipt(receipt.hash, invoice);
console.log("\n[4] Independent receipt verification from Horizon:");
console.log(JSON.stringify(verification, null, 2));
if (!verification.verified) process.exit(1);
console.log("\nDemo OK: denied proposal never signed, approved invoice settled and verified.");
