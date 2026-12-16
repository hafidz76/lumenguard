// Stellar testnet payment execution. Secret key is read from env by the CLI
// only; it never reaches the browser UI.
import {
  Keypair, Horizon, TransactionBuilder, Operation, Asset, Memo, Networks,
} from "@stellar/stellar-sdk";
import { invoiceMemo } from "./policy.js";

export const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
const REQUEST_TIMEOUT_MS = 30_000;

export function horizon() {
  return new Horizon.Server(HORIZON_TESTNET);
}

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`${label} timed out after ${REQUEST_TIMEOUT_MS}ms (Horizon unreachable?)`)),
        REQUEST_TIMEOUT_MS
      )
    ),
  ]);
}

// Turn Horizon's error payloads into a sentence a human can act on.
export function describeHorizonError(e) {
  const codes = e?.response?.data?.extras?.result_codes;
  if (codes) {
    const ops = (codes.operations ?? []).join(", ");
    return `Stellar rejected the transaction: ${codes.transaction}${ops ? ` (${ops})` : ""}`;
  }
  if (e?.response?.status === 404) return "account not found on testnet (unfunded?)";
  return e?.message ?? String(e);
}

export async function fundTestnetAccount(publicKey) {
  const res = await fetch(
    `https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`,
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }
  );
  if (!res.ok) throw new Error(`Friendbot failed: HTTP ${res.status}`);
  return res.json();
}

// Horizon ingestion can lag a few seconds behind Friendbot/ledger close,
// so account loads retry with backoff before giving up.
export async function loadAccountWithRetry(publicKey, server = horizon(), attempts = 5) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await withTimeout(server.loadAccount(publicKey), "loadAccount");
    } catch (e) {
      if (e?.response?.status === 404 && i === attempts - 1) throw e;
      lastError = e;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw lastError;
}

export async function accountExists(publicKey, server = horizon()) {
  try {
    await loadAccountWithRetry(publicKey, server, 3);
    return true;
  } catch (e) {
    if (e?.response?.status === 404) return false;
    throw new Error(describeHorizonError(e));
  }
}

export async function payInvoice({ secret, invoice }) {
  const source = Keypair.fromSecret(secret);
  const server = horizon();

  // A payment to a non-existent account fails on Stellar; say so up front
  // instead of burning a submission to learn it.
  if (!(await accountExists(invoice.destination, server)))
    throw new Error(
      "destination account does not exist on testnet yet; fund it first " +
      "(Friendbot) or use create-account for a first payment"
    );

  let account;
  try {
    account = await loadAccountWithRetry(source.publicKey(), server);
  } catch (e) {
    throw new Error(`agent account unusable: ${describeHorizonError(e)}`);
  }

  const tx = new TransactionBuilder(account, {
    fee: "1000", // stroops; testnet base fee is tiny
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: invoice.destination,
        asset: Asset.native(),
        amount: String(invoice.amountXlm),
      })
    )
    .addMemo(Memo.text(invoiceMemo(invoice)))
    .setTimeout(120)
    .build();
  tx.sign(source);
  try {
    const result = await withTimeout(server.submitTransaction(tx), "submitTransaction");
    return {
      hash: result.hash,
      ledger: result.ledger,
      explorer: `https://stellar.expert/explorer/testnet/tx/${result.hash}`,
    };
  } catch (e) {
    throw new Error(describeHorizonError(e));
  }
}

// Verify a receipt independently: fetch the tx and check memo + payment op.
export async function verifyReceipt(hash, invoice) {
  const server = horizon();
  let tx, ops;
  try {
    tx = await withTimeout(server.transactions().transaction(hash).call(), "fetch tx");
    ops = await withTimeout(server.operations().forTransaction(hash).call(), "fetch ops");
  } catch (e) {
    throw new Error(`receipt lookup failed: ${describeHorizonError(e)}`);
  }
  const payment = ops.records.find((o) => o.type === "payment");
  const checks = {
    successful: tx.successful === true,
    memoMatches: tx.memo === invoiceMemo(invoice),
    destinationMatches: payment?.to === invoice.destination,
    amountMatches:
      payment !== undefined && Number(payment.amount) === Number(invoice.amountXlm),
  };
  return { ...checks, verified: Object.values(checks).every(Boolean) };
}
