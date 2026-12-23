// Prints due=true when the published snapshot is old enough to refresh. GitHub starts scheduled runs
// late or skips them, so the workflow asks often and this keeps it to one refresh about every 3 hours.
import fs from 'node:fs';

const MIN_AGE_MINUTES = 160;
const file = new URL('../public/data/dashboard.json', import.meta.url);
const { ts } = JSON.parse(fs.readFileSync(file, 'utf8'));
const minutes = (Date.now() - Date.parse(ts)) / 60_000;
console.error(`snapshot from ${ts}, ${Math.round(minutes)} minutes old`);
console.log(`due=${!(minutes < MIN_AGE_MINUTES)}`);
