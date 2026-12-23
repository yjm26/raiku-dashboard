// Daily records behind the charts: one entry per UTC day, oldest first, kept for good.

/**
 * Write one day's record. A figure that couldn't be read (null) never overwrites one read earlier the
 * same day, and is left out rather than stored as zero.
 */
export function upsertDay(history, entry) {
  const known = Object.fromEntries(Object.entries(entry).filter(([, value]) => value != null));
  const existing = history.find((day) => day.date === entry.date);
  return [...history.filter((day) => day.date !== entry.date), { ...existing, ...known }]
    .sort((a, b) => a.date.localeCompare(b.date));
}

const DAY_MS = 86_400_000;

/**
 * Yearly yield actually earned over the last `days`, from how much the pool's rate grew, compounded.
 * One epoch's APY swings with fees and luck; this doesn't. Null until enough days are recorded.
 */
export function realisedApy(history, days) {
  const rated = history.filter((day) => Number(day?.rate) > 0);
  const last = rated.at(-1);
  if (!last) return null;
  const from = Date.parse(last.date) - days * DAY_MS;
  const first = rated.filter((day) => Date.parse(day.date) <= from).at(-1);
  if (!first) return null;
  const span = (Date.parse(last.date) - Date.parse(first.date)) / DAY_MS;
  return ((last.rate / first.rate) ** (365 / span) - 1) * 100;
}
