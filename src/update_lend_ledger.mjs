// Bring data/lend_ledger.json up to date and check it against the vault's balance on chain.
// The first run builds it from the vault's full history (about a hundred transactions).
import fs from 'node:fs';
import { p } from './paths.mjs';
import { fetchEach, listSignaturesSince } from './ledger_sync.mjs';
import { applyLendTransactions, createLendLedger, lendChanges } from './lend_ledger.mjs';

/**
 * `vaultBalance` (raw string) was read at `slot`; the ledger advances to exactly that slot.
 */
export async function updateLendLedger({ mint, vaultBalance, slot, now, file = p('lend_ledger.json') }) {
  const ledger = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : createLendLedger();
  const sigs = (await listSignaturesSince(ledger.account, ledger.lastSignature)).filter((s) => s.slot <= slot);
  const txs = await fetchEach(sigs, (tx, s) => lendChanges(tx, { sig: s.sig, mint }));
  applyLendTransactions(ledger, txs);
  ledger.lastCheck = { time: now, slot, vault: vaultBalance, matches: ledger.total === vaultBalance };
  fs.writeFileSync(file, JSON.stringify(ledger));
  return { ledger, added: txs.length };
}
