import fs from 'node:fs';
import path from 'node:path';
import { buildSnapshot } from './build_snapshot.mjs';
import { OUT_SNAPSHOT, p } from './paths.mjs';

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

const ytLedgers = [];
for (const name of ['yt_ledger.json', 'yt_ledger_jan27.json']) {
  try {
    ytLedgers.push(JSON.parse(fs.readFileSync(p(name), 'utf8')));
  } catch {
    // Missing YT ledger files are optional.
  }
}

// Points and days held as of the moment the balances were read.
const snapshot = buildSnapshot({
  holdersData,
  firstSeenData,
  pdaLabels,
  history,
  ledger,
  ytLedgers: ytLedgers.length ? ytLedgers : null,
  now: holdersData.fetchedAt || Date.now(),
});
const output = `${JSON.stringify(snapshot, null, 2)}\n`;
fs.mkdirSync(path.dirname(OUT_SNAPSHOT), { recursive: true });
const tmpSnapshot = `${OUT_SNAPSHOT}.tmp.${process.pid}`;
fs.writeFileSync(tmpSnapshot, output, 'utf8');
fs.renameSync(tmpSnapshot, OUT_SNAPSHOT);

const bytes = fs.statSync(OUT_SNAPSHOT).size;
console.log(`dashboard snapshot generated: ${OUT_SNAPSHOT}`);
console.log(`  bytes: ${bytes}`);
console.log(`  real wallets: ${snapshot.stats.realWallets} | total points: ${Math.round(snapshot.stats.totalPoints).toLocaleString()} | daily: ${Math.round(snapshot.stats.dailyPoints).toLocaleString()}`);
console.log(`  top-10 share: ${snapshot.stats.top10Share.toFixed(1)}% | new holders 7d: ${snapshot.newHolders.length}`);
