import fs from 'node:fs';
import path from 'node:path';
import { buildSnapshot } from './build_snapshot.mjs';
import { OUT_SNAPSHOT, p } from './paths.mjs';
import { ytLedgerFiles } from './yt_ledger.mjs';

const holdersData = JSON.parse(fs.readFileSync(p('holders_full.json'), 'utf8'));
const firstSeenData = JSON.parse(fs.readFileSync(p('firstseen.json'), 'utf8'));
let pdaLabels = {};
try {
  pdaLabels = JSON.parse(fs.readFileSync(p('pda_labels.json'), 'utf8'));
} catch {
  // PDA labels are optional; the snapshot builder supplies a generic label.
}
let history = [];
try {
  history = JSON.parse(fs.readFileSync(p('history.json'), 'utf8'));
} catch {
  // History is optional; charts simply stay empty until points accumulate.
}

let ledger = null;
try {
  ledger = JSON.parse(fs.readFileSync(p('ledger.json'), 'utf8'));
} catch {
  // No ledger yet: points fall back to the balance × days estimate.
}

const ytLedgers = ytLedgerFiles().map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));

const optional = (name, fallback) => {
  try { return JSON.parse(fs.readFileSync(p(name), 'utf8')); } catch { return fallback; }
};

// Points and days held as of the moment the balances were read.
const snapshot = buildSnapshot({
  holdersData,
  firstSeenData,
  pdaLabels,
  history,
  ledger,
  ytLedgers: ytLedgers.length ? ytLedgers : null,
  lendLedger: optional('lend_ledger.json', null),
  protocolHistory: optional('protocol_history.json', []),
  marketHistory: optional('market_history.json', []),
  now: holdersData.fetchedAt || Date.now(),
});
// Points and times need no more than a few decimals; balances keep all nine.
const ROUNDED = { score: 4, points: 4, ytDays: 4, daysHeld: 4, sharePct: 6 };
const output = JSON.stringify(snapshot, (key, value) => (typeof value === 'number' && key in ROUNDED ? Number(value.toFixed(ROUNDED[key])) : value));
fs.mkdirSync(path.dirname(OUT_SNAPSHOT), { recursive: true });
const tmpSnapshot = `${OUT_SNAPSHOT}.tmp.${process.pid}`;
fs.writeFileSync(tmpSnapshot, output, 'utf8');
fs.renameSync(tmpSnapshot, OUT_SNAPSHOT);

const bytes = fs.statSync(OUT_SNAPSHOT).size;
console.log(`dashboard snapshot generated: ${OUT_SNAPSHOT}`);
console.log(`  bytes: ${bytes}`);
console.log(`  real wallets: ${snapshot.stats.realWallets} | total points: ${Math.round(snapshot.stats.totalPoints).toLocaleString()} | daily: ${Math.round(snapshot.stats.dailyPoints).toLocaleString()}`);
console.log(`  top-10 share: ${snapshot.stats.top10Share.toFixed(1)}% | new holders 7d: ${snapshot.newHolders.length}`);
