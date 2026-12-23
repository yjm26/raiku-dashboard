// Who put the rkuSOL inside Jupiter Lend. A deposit leaves the wallet's balance at zero, so without
// this a borrower looks like someone who sold. Every change to the vault's rkuSOL account is read
// and credited to the wallet that made it; the credits must add up to the vault's balance.

export const LEND_VAULT = {
  protocol: 'Jupiter Lend',
  owner: '7s1da8DduuBFqGra5bJBjpnvL5E9mGzCuMk1Qkh4or2Z',
  account: '8zEK5tSKQogXFTY2tUwDAzrptMgCQonQatsYr1U3LKR6',
};
const DAY = 86_400;
const RECENT_DAYS = 35;
const UNITS = 1e9;

const toUi = (raw) => Number(raw) / UNITS;

export function createLendLedger({ protocol, owner, account } = LEND_VAULT) {
  return { protocol, owner, account, lastSignature: null, lastSlot: 0, transactions: 0, total: '0', liquidated: '0', wallets: {}, recent: [] };
}

/**
 * One transaction (RPC json encoding) as rkuSOL changes per owner: { sig, slot, time, payer, changes }.
 */
export function lendChanges(tx, { sig, mint }) {
  const [first] = tx.transaction.message.accountKeys;
  const changes = {};
  for (const [balances, sign] of [[tx.meta.preTokenBalances, -1n], [tx.meta.postTokenBalances, 1n]]) {
    for (const b of balances || []) {
      if (b.mint !== mint) continue;
      changes[b.owner] = (changes[b.owner] ?? 0n) + sign * BigInt(b.uiTokenAmount.amount);
    }
  }
  return {
    sig, slot: tx.slot, time: tx.blockTime,
    payer: typeof first === 'string' ? first : first.pubkey,
    changes: tx.meta.err ? {} : Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== 0n).map(([owner, v]) => [owner, v.toString()])),
  };
}

/**
 * Apply transactions, oldest first. A deposit is credited to the wallet whose balance fell by the same
 * amount (or, when it was bought in the same transaction, to whoever signed). A withdrawal is taken off
 * the wallet that received it. rkuSOL that goes to someone with nothing deposited is a liquidation:
 * the chain doesn't say whose position it came from, so it is counted on its own.
 */
export function applyLendTransactions(ledger, txs) {
  for (const tx of txs) {
    const moved = BigInt(tx.changes[ledger.owner] ?? '0');
    if (moved !== 0n) {
      const match = Object.entries(tx.changes).find(([owner, v]) => owner !== ledger.owner && BigInt(v) === -moved)?.[0];
      const wallet = match ?? tx.payer;
      const held = BigInt(ledger.wallets[wallet]?.amount ?? '0');
      const change = moved > 0n ? moved : (held < -moved ? -held : moved);
      if (change !== 0n) {
        const row = ledger.wallets[wallet] ??= { amount: '0', first: tx.time, last: tx.time };
        row.amount = (held + change).toString();
        row.last = tx.time;
        ledger.recent.push([tx.time, wallet, change.toString()]);
      }
      ledger.liquidated = (BigInt(ledger.liquidated) + change - moved).toString();
      ledger.total = (BigInt(ledger.total) + moved).toString();
    }
    ledger.lastSignature = tx.sig;
    ledger.lastSlot = tx.slot;
    ledger.transactions += 1;
  }
  const last = txs.at(-1)?.time;
  if (last) ledger.recent = ledger.recent.filter(([time]) => time >= last - RECENT_DAYS * DAY);
  return ledger;
}

// Below this a deposit is the rounding left behind by a full withdrawal.
const DUST = 1e-6;

/**
 * What the dashboard needs: rkuSOL deposited per wallet, and whether the credits match the vault.
 */
export function lendSummary(ledger) {
  if (!ledger) return null;
  const wallets = Object.entries(ledger.wallets)
    .map(([owner, row]) => ({ owner, amount: toUi(row.amount), first: row.first, last: row.last }))
    .filter((row) => row.amount > DUST)
    .sort((a, b) => b.amount - a.amount || a.owner.localeCompare(b.owner));
  return {
    protocol: ledger.protocol,
    vault: ledger.owner,
    total: toUi(ledger.total),
    liquidated: toUi(ledger.liquidated),
    transactions: ledger.transactions,
    check: ledger.lastCheck ?? null,
    wallets,
  };
}

// Net rkuSOL each wallet put into the vault since `start` (unix seconds).
export function lendDepositsSince(ledger, start) {
  const out = new Map();
  for (const [time, owner, change] of ledger?.recent ?? []) {
    if (time >= start) out.set(owner, (out.get(owner) ?? 0) + toUi(change));
  }
  return out;
}
