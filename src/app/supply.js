// Who holds the supply, in five fixed groups. A group keeps its fill everywhere on the page.
export const GROUPS = [
  { key: 'lend', name: 'Jupiter Lend' },
  { key: 'exponent', name: 'Exponent' },
  { key: 'kamino', name: 'Kamino' },
  { key: 'other', name: 'Other programs' },
  { key: 'wallets', name: 'Wallets' },
];

export function groupOf(row) {
  if (!row?.isPda) return 'wallets';
  const label = String(row.pdaLabel || '');
  return GROUPS.find((group) => label.startsWith(group.name))?.key ?? 'other';
}

// { wallets, protocols: { name: amount } } → amount per group.
export function groupSupply({ wallets = 0, protocols = {} }) {
  const out = { lend: 0, exponent: 0, kamino: 0, other: 0, wallets: Number(wallets) || 0 };
  for (const [name, amount] of Object.entries(protocols)) {
    out[GROUPS.find((group) => group.name === name)?.key ?? 'other'] += Number(amount) || 0;
  }
  return out;
}

export const totalOf = (groups) => GROUPS.reduce((sum, { key }) => sum + groups[key], 0);

export function supplyNow(snapshot) {
  const { defi } = snapshot ?? {};
  if (!defi?.protocols?.length) return null;
  const groups = groupSupply({ wallets: defi.walletSupply, protocols: Object.fromEntries(defi.protocols.map((p) => [p.name, p.amount])) });
  return totalOf(groups) > 0 ? groups : null;
}

// One point per day, oldest first.
export function supplySeries(history = []) {
  return [...history]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((day) => ({ label: day.date, ...groupSupply(day) }))
    .filter((day) => totalOf(day) > 0);
}

/**
 * Split `slots` equal slots by share (largest remainder), so they always add up. Any group with at
 * least half a slot gets one.
 */
export function slotCounts(groups, slots = 100) {
  const total = totalOf(groups);
  const exact = GROUPS.map(({ key }) => ({ key, value: total ? groups[key] / total * slots : 0 }));
  const counts = exact.map(({ key, value }) => ({ key, count: value >= 0.5 ? Math.max(1, Math.floor(value)) : 0, rest: value - Math.floor(value) }));
  let left = slots - counts.reduce((sum, c) => sum + c.count, 0);
  for (const c of [...counts].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    if (c.count > 0) { c.count += 1; left -= 1; }
  }
  if (left !== 0) counts.reduce((a, b) => (b.count > a.count ? b : a)).count += left;
  return Object.fromEntries(counts.map(({ key, count }) => [key, count]));
}

// The group's largest one-day gain, to mark on the chart.
export function biggestDay(series, key) {
  let best = null;
  for (let i = 1; i < series.length; i++) {
    const gain = series[i][key] - series[i - 1][key];
    if (!best || gain > best.gain) best = { label: series[i].label, gain };
  }
  return best;
}
