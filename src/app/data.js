const isRecord = (value) => (
  value !== null
  && typeof value === 'object'
  && !Array.isArray(value)
);

const cloneArray = (value) => (Array.isArray(value) ? [...value] : []);

/**
 * Format a dashboard number using the US locale and two decimal places by default.
 * Pass Intl.NumberFormat options to override the defaults.
 */
export function formatNumber(value, options = {}) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return '—';
  }

  const suppliedOptions = options ?? {};
  const formatOptions = {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...suppliedOptions,
  };

  if (
    suppliedOptions.maximumFractionDigits !== undefined
    && suppliedOptions.minimumFractionDigits === undefined
  ) {
    formatOptions.minimumFractionDigits = Math.min(
      2,
      suppliedOptions.maximumFractionDigits,
    );
  }

  if (
    suppliedOptions.minimumFractionDigits !== undefined
    && suppliedOptions.maximumFractionDigits === undefined
  ) {
    formatOptions.maximumFractionDigits = Math.max(
      2,
      suppliedOptions.minimumFractionDigits,
    );
  }

  return new Intl.NumberFormat('en-US', formatOptions).format(number);
}

/**
 * Format a large number compactly for tight spaces (e.g. 20.8M, 16K).
 */
export function formatCompact(value, maximumFractionDigits = 1) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return '—';
  }

  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits }).format(number);
}

/**
 * Points leaderboard: current holders plus wallets that sold out (they keep their points), by points.
 */
export function leaderboardRows(realRows = [], formerHolders = []) {
  const former = formerHolders.map((row) => ({ owner: row.owner, amount: 0, daysHeld: row.daysHeld, score: row.points, isPda: false, firstMs: row.firstMs, exitMs: row.exitMs, ...(row.lent ? { lent: row.lent } : {}) }));
  return [...realRows, ...former]
    .sort((a, b) => b.score - a.score || a.owner.localeCompare(b.owner))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

/**
 * Change between the two latest daily records. A day where the figure couldn't be read is skipped, so
 * an outage never shows up as a fall to zero.
 */
export function dailyChange(history, key) {
  const read = history.filter((day) => Number(day?.[key]) > 0);
  return read.length < 2 ? null : Number(read.at(-1)[key]) - Number(read.at(-2)[key]);
}

/**
 * Daily APY points from snapshot history (APY stored as a fraction), oldest first.
 */
export function apySeries(history = []) {
  return [...history]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .filter((entry) => Number(entry?.apy) > 0)
    .map((entry) => ({ label: entry.date, apy: Number(entry.apy) * 100 }));
}

/**
 * Daily numeric series from snapshot history for any positive metric (tvlSol, supply, rate, etc.).
 */
export function historySeries(history = [], key, scale = 1) {
  return [...history]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .filter((entry) => Number(entry?.[key]) > 0)
    .map((entry) => ({ label: entry.date, value: Number(entry[key]) * scale }));
}

/**
 * Shorten a wallet address while retaining its beginning and end for recognition.
 */
export function formatAddress(address, head = 5, tail = 5) {
  if (address === null || address === undefined) {
    return '';
  }

  const value = String(address);
  const prefixLength = Math.max(0, head);
  const suffixLength = Math.max(0, tail);

  if (value.length <= prefixLength + suffixLength) {
    return value;
  }

  const suffix = suffixLength === 0 ? '' : value.slice(-suffixLength);
  return `${value.slice(0, prefixLength)}…${suffix}`;
}

/**
 * Normalize data at the application boundary so rendering code can rely on a
 * stable snapshot shape without changing meaningful values such as zero.
 */
export function normalizeSnapshot(raw) {
  if (!isRecord(raw)) {
    throw new TypeError('Dashboard snapshot must be an object.');
  }

  const stats = isRecord(raw.stats) ? { ...raw.stats } : {};
  const pie = isRecord(raw.pie) ? { ...raw.pie } : {};
  const coverage = isRecord(raw.coverage) ? { ...raw.coverage } : {};

  return {
    ...raw,
    stats,
    pie: {
      ...pie,
      labels: cloneArray(pie.labels),
      amounts: cloneArray(pie.amounts),
    },
    topHolders: cloneArray(raw.topHolders),
    holderTimeline: cloneArray(raw.holderTimeline),
    dailyTimeline: cloneArray(raw.dailyTimeline),
    newHolders: cloneArray(raw.newHolders),
    history: cloneArray(raw.history),
    realRows: cloneArray(raw.realRows),
    protocolHistory: cloneArray(raw.protocolHistory),
    // Every owner, largest balance first. The snapshot stores programs apart so wallets aren't sent twice.
    allRows: [...cloneArray(raw.realRows), ...cloneArray(raw.programRows)].sort((a, b) => b.amount - a.amount),
    coverage: {
      ...coverage,
      found: coverage.found ?? 0,
      total: coverage.total ?? 0,
    },
  };
}

/**
 * Load the dashboard snapshot from the static file shipped with the build. The data job rewrites it
 * and redeploys the site; nothing here depends on another server.
 */
export async function loadDashboardSnapshot() {
  const response = await fetch('/data/dashboard.json');
  if (!response.ok) {
    const status = response.status ? ` ${response.status}` : '';
    const statusText = response.statusText ? ` ${response.statusText}` : '';
    throw new Error(`Failed to load dashboard snapshot:${status}${statusText}`);
  }
  return normalizeSnapshot(await response.json());
}
