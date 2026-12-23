// One-off: rebuild data/protocol_history.json from the balances committed on each past day.
// Run in a full clone: node src/backfill_protocol_history.mjs. update_daily.mjs appends from there.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { p, ROOT } from './paths.mjs';
import { supplyByProtocol } from './protocols.mjs';
import { isProgramDerived } from './solana_address.mjs';

const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const labels = JSON.parse(fs.readFileSync(p('pda_labels.json'), 'utf8'));
// Early snapshots flagged wallets they couldn't fetch as programs, so the flag alone isn't trusted.
const derived = new Map();
const isDerived = (owner) => derived.get(owner) ?? derived.set(owner, isProgramDerived(owner)).get(owner);
const isProgram = (h) => Boolean(h.pdaProgram && h.pdaProgram !== SYSTEM_PROGRAM) || isDerived(h.owner);

const days = new Map();
for (const hash of git('log', '--reverse', '--format=%H', '--', 'data/holders_full.json').trim().split('\n')) {
  const data = JSON.parse(git('show', `${hash}:data/holders_full.json`));
  if (!data.fetchedAt || !data.holders?.length) continue;
  const date = data.fetchedAt.slice(0, 10);
  days.set(date, { date, ...supplyByProtocol(data.holders, labels, isProgram) }); // last commit of a day wins
}
const history = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
fs.writeFileSync(p('protocol_history.json'), JSON.stringify(history, null, 1));
console.log(`protocol history: ${history.length} days, ${history[0].date} to ${history.at(-1).date}`);
