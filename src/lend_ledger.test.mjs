import assert from 'node:assert/strict';
import test from 'node:test';
import { LEND_VAULT, applyLendTransactions, createLendLedger, lendChanges, lendDepositsSince, lendSummary } from './lend_ledger.mjs';

const VAULT = LEND_VAULT.owner;
const ui = (amount) => String(Math.round(amount * 1e9));
let slot = 0;
const tx = (changes, payer = 'someone', time = 1_000_000 + slot) => ({ sig: `s${slot}`, slot: slot++, time, payer, changes: Object.fromEntries(Object.entries(changes).map(([owner, v]) => [owner, ui(v)])) });

test('deposits and withdrawals are credited to the wallet that made them', () => {
  const ledger = applyLendTransactions(createLendLedger(), [
    tx({ alice: -100, [VAULT]: 100 }, 'relayer'),
    tx({ bob: -5, [VAULT]: 5 }),
    tx({ alice: 30, [VAULT]: -30 }, 'alice'),
    tx({}, 'alice'), // borrowed or repaid USDC only
  ]);
  const summary = lendSummary(ledger);
  assert.deepEqual(summary.wallets.map((w) => [w.owner, w.amount]), [['alice', 70], ['bob', 5]]);
  assert.equal(summary.total, 75);
  assert.equal(summary.transactions, 4);
});

test('rkuSOL bought and deposited in one transaction is credited to the signer', () => {
  const ledger = applyLendTransactions(createLendLedger(), [tx({ pool: -40, router: 0.5, [VAULT]: 39.5 }, 'carol')]);
  assert.deepEqual(lendSummary(ledger).wallets.map((w) => [w.owner, w.amount]), [['carol', 39.5]]);
});

test('liquidations are counted apart, and everything still adds up to the vault', () => {
  const ledger = applyLendTransactions(createLendLedger(), [
    tx({ alice: -10, [VAULT]: 10 }),
    tx({ liquidator: 0.4, [VAULT]: -0.4 }, 'liquidator'),
  ]);
  const summary = lendSummary(ledger);
  assert.equal(summary.liquidated, 0.4);
  assert.equal(summary.total, 9.6);
  assert.equal(summary.wallets.some((w) => w.owner === 'liquidator'), false);
  assert.equal(BigInt(ledger.wallets.alice.amount) - BigInt(ledger.liquidated), BigInt(ledger.total));
});

test('the rounding left by a full withdrawal is not a deposit', () => {
  const ledger = applyLendTransactions(createLendLedger(), [tx({ dan: -4.000000001, [VAULT]: 4.000000001 }), tx({ dan: 3.999999999, [VAULT]: -3.999999999 })]);
  assert.deepEqual(lendSummary(ledger).wallets, []);
});

test('lendDepositsSince nets a period', () => {
  const ledger = applyLendTransactions(createLendLedger(), [tx({ a: -5, [VAULT]: 5 }, 'a', 100), tx({ a: -7, [VAULT]: 7 }, 'a', 200), tx({ a: 2, [VAULT]: -2 }, 'a', 300)]);
  assert.deepEqual([...lendDepositsSince(ledger, 150)], [['a', 5]]);
  assert.equal(lendDepositsSince(null, 0).size, 0);
});

test('lendChanges reduces an RPC transaction to changes per owner', () => {
  const balance = (owner, amount, mint = 'M') => ({ owner, mint, uiTokenAmount: { amount } });
  const rpc = { slot: 9, blockTime: 50, transaction: { message: { accountKeys: ['payer', 'x'] } }, meta: { err: null, preTokenBalances: [balance('a', '100'), balance('v', '0'), balance('a', '7', 'other')], postTokenBalances: [balance('v', '100'), balance('q', '3', 'other')] } };
  assert.deepEqual(lendChanges(rpc, { sig: 'z', mint: 'M' }), { sig: 'z', slot: 9, time: 50, payer: 'payer', changes: { a: '-100', v: '100' } });
  assert.deepEqual(lendChanges({ ...rpc, meta: { ...rpc.meta, err: { x: 1 } } }, { sig: 'z', mint: 'M' }).changes, {});
});
