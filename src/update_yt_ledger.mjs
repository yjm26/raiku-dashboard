// Daily step: bring data/yt_ledger.json up to date and check it against the live YT positions.
import fs from 'node:fs';
import path from 'node:path';
import { p } from './paths.mjs';
import { rpc } from './rpc.mjs';
import { encodeBase58 } from './solana_address.mjs';
import { fetchEach, listSignaturesSince } from './ledger_sync.mjs';
import { EXPONENT_CORE, applyYtTransactions, createYtLedger, ytEventsOf, ytLedgerFiles, ytMismatches } from './yt_ledger.mjs';

// Exponent's wrapped rkuSOL (SY). Every rkuSOL market, past and future, is a vault over this mint.
const SY_MINT = '84nsuBADtkK8jwBrPFMiVVDm7PxN7Ytducf1Um7vxkYS';

const VAULT_DISCRIMINATOR = Buffer.from([211, 8, 232, 43, 2, 152, 117, 119]);
const POSITION_DISCRIMINATOR = encodeBase58(Buffer.from([227, 92, 146, 49, 29, 85, 71, 94]));

// The Exponent vault: its YT mint and escrow, and when its YT matures.
export async function readVault(vault) {
  const account = (await rpc('getAccountInfo', [vault, { encoding: 'base64' }]))?.value;
  if (!account || account.owner !== EXPONENT_CORE) throw new Error(`vault ${vault} not found`);
  const data = Buffer.from(account.data[0], 'base64');
  if (!data.subarray(0, 8).equals(VAULT_DISCRIMINATOR)) throw new Error(`${vault} is not an Exponent vault`);
  const key = (i) => encodeBase58(data.subarray(8 + 32 * i, 8 + 32 * (i + 1)));
  const start = data.readUInt32LE(264);
  return { mintYt: key(2), mintPt: key(3), escrow: key(4), vaultPosition: key(6), start, maturity: start + data.readUInt32LE(268) };
}

// Live YT balance and owner of every position in the vault, and the slot they were read at.
export async function readYtPositions(vault) {
  const res = await rpc('getProgramAccounts', [EXPONENT_CORE, { encoding: 'base64', withContext: true, dataSlice: { offset: 8, length: 72 }, filters: [{ memcmp: { offset: 0, bytes: POSITION_DISCRIMINATOR } }, { memcmp: { offset: 40, bytes: vault } }] }]);
  const balances = {};
  const owners = {};
  for (const { pubkey, account } of res.value) {
    const data = Buffer.from(account.data[0], 'base64');
    owners[pubkey] = encodeBase58(data.subarray(0, 32));
    balances[pubkey] = String(data.readBigUInt64LE(64));
  }
  return { balances, owners, slot: res.context.slot };
}

// Transactions shaped for applyYtTransactions.
export const decodeForLedger = (ledger) => (tx, s) => ({
  sig: s.sig, slot: tx.slot, time: tx.blockTime,
  ...(tx.meta.err ? { events: [], escrowDelta: 0n, eventDelta: 0n } : ytEventsOf(tx, ledger)),
});

// Returns null until the ledger exists (built once from the full history).
export async function updateYtLedger({ now, file = p('yt_ledger.json') }) {
  if (!fs.existsSync(file)) return null;
  const ledger = JSON.parse(fs.readFileSync(file, 'utf8'));
  const live = await readYtPositions(ledger.vault);
  const sigs = (await listSignaturesSince(ledger.escrow, ledger.lastSignature)).filter((s) => s.slot <= live.slot);
  const txs = await fetchEach(sigs, decodeForLedger(ledger));
  applyYtTransactions(ledger, txs);
  for (const [position, owner] of Object.entries(live.owners)) if (ledger.positions[position]) ledger.positions[position].owner = owner;
  const mismatched = ytMismatches(ledger, live.balances);
  ledger.lastCheck = { time: now, slot: live.slot, positions: Object.keys(live.balances).length, mismatches: mismatched.length, mismatched: mismatched.slice(0, 50) };
  fs.writeFileSync(file, JSON.stringify(ledger));
  return { ledger, added: txs.length, mismatches: mismatched };
}

// Addresses of all Exponent vaults over rkuSOL.
export async function findVaults() {
  const res = await rpc('getProgramAccounts', [EXPONENT_CORE, { encoding: 'base64', dataSlice: { offset: 0, length: 0 }, filters: [{ memcmp: { offset: 0, bytes: encodeBase58(VAULT_DISCRIMINATOR) } }, { memcmp: { offset: 40, bytes: SY_MINT } }] }]);
  return res.map(({ pubkey }) => pubkey);
}

// Start a ledger for each live market that has none yet. It fills from the vault's full history on
// the same run. Markets that ended before they were ever tracked are left alone.
export async function trackNewVaults({ now, vaults }) {
  const known = new Set(ytLedgerFiles().map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).vault));
  const added = [];
  for (const vault of vaults) {
    if (known.has(vault)) continue;
    const { escrow, maturity, vaultPosition } = await readVault(vault);
    if (maturity <= now) continue;
    const name = `yt_ledger_${new Date(maturity * 1000).toISOString().slice(0, 10)}_${vault.slice(0, 6)}.json`;
    fs.writeFileSync(p(name), JSON.stringify(createYtLedger({ vault, escrow, maturity, vaultPosition })));
    added.push(name);
  }
  return added;
}

// Update the ledger of every Exponent market (data/yt_ledger*.json), adding new markets first.
export async function updateAllYtLedgers({ now }) {
  try {
    for (const name of await trackNewVaults({ now, vaults: await findVaults() })) console.log(`  YT ledger: new market, tracking ${name}`);
  } catch (e) { console.log('  YT market discovery ERR', e.message); }
  const files = ytLedgerFiles().map((file) => ({ name: path.basename(file), file }));
  const results = [];
  for (const { name, file } of files) {
    const res = await updateYtLedger({ now, file });
    if (res) results.push({ name, ...res });
  }
  return results;
}
