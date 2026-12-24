import { flows, ownerSummary } from './ledger.mjs';
import { ytHolders } from './yt_ledger.mjs';
import { isProgramDerived } from './solana_address.mjs';
import { labelPda, protocolGroupOf } from './protocols.mjs';
import { realisedApy } from './history.mjs';
import { lendDepositsSince, lendSummary } from './lend_ledger.mjs';

const DAY_MS = 86_400_000;
const DEFAULT_LAUNCH_DATE = '2026-05-11T21:00:00Z';
// Exponent lists a 3x Raiku points boost for staked YT: an estimate, not an official Raiku figure.
const YT_POINTS_PER_DAY = 3;
// Personal-wallet balance buckets, in rkuSOL: [min, max).
const SIZE_BUCKETS = [[0, 1], [1, 10], [10, 100], [100, 1000], [1000, null]];

const asFiniteNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const toMilliseconds = (value, fallback) => {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.getTime() : fallback;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

const hasUnixTimestamp = (value) => (
  value !== null
  && value !== undefined
  && Number.isFinite(Number(value))
);

const compareByOwner = (left, right) => left.owner.localeCompare(right.owner);

const compareByScore = (left, right) => (
  right.score - left.score || compareByOwner(left, right)
);

const compareByAmount = (left, right) => (
  right.amount - left.amount || compareByOwner(left, right)
);

const compareByFirstSeenDesc = (left, right) => (
  right.firstMs - left.firstMs || compareByOwner(left, right)
);

/**
 * Build the JSON view model consumed by the React dashboard.
 *
 * All inputs are already loaded source data. Keeping file I/O in the generator
 * makes this function portable and deterministic for fixture-based tests.
 */
export function buildSnapshot({ holdersData, firstSeenData = {}, pdaLabels = {}, now = Date.now(), history = [], ledger = null, ytLedger = null, ytLedgers = null, lendLedger = null, protocolHistory = [], marketHistory = [] }) {
  if (!holdersData || !Array.isArray(holdersData.holders)) {
    throw new TypeError('holdersData.holders must be an array');
  }

  const nowMs = toMilliseconds(now, Date.now());
  const nowSec = nowMs / 1000;
  const programs = new Set(ledger?.programs || []);
  const isLedgerWallet = (owner) => !programs.has(owner) && !isProgramDerived(owner);
  // Exact figures from the ledger, only when its balance agrees with today's on-chain balance.
  const fromLedger = (owner, amount) => {
    const summary = ledger ? ownerSummary(ledger, owner, nowSec) : null;
    return summary && Math.abs(summary.balance - amount) < 1e-9 ? summary : null;
  };
  const statsSource = holdersData.stats && typeof holdersData.stats === 'object'
    ? holdersData.stats
    : {};
  // rkuSOL each wallet has deposited in Jupiter Lend: still theirs, though their balance shows zero.
  const lend = lendSummary(lendLedger);
  const lentBy = new Map((lend?.wallets ?? []).map((row) => [row.owner, row.amount]));
  const withLent = (owner) => (lentBy.has(owner) ? { lent: lentBy.get(owner) } : {});
  const launchDate = statsSource.launchDate || DEFAULT_LAUNCH_DATE;
  const launchMs = toMilliseconds(launchDate, Date.parse(DEFAULT_LAUNCH_DATE));
  const supply = asFiniteNumber(holdersData.supplyUi);

  const firstMsOf = (owner) => {
    const firstSeen = firstSeenData?.[owner];
    return hasUnixTimestamp(firstSeen) ? Number(firstSeen) * 1000 : launchMs;
  };

  const rows = holdersData.holders.map((holder) => {
    const amount = asFiniteNumber(holder.amountUi);
    const sharePct = Number.isFinite(Number(holder.share))
      ? Number(holder.share) * 100
      : (supply ? amount / supply * 100 : 0);
    // Off-curve owners are program-controlled, whatever the input data says.
    const programDerived = isProgramDerived(holder.owner);
    const isPda = Boolean(holder.isPda) || programDerived;
    // Ledger (personal wallets only, whose histories are complete): points for the balance actually
    // held each day. Otherwise an estimate from today's balance.
    const exact = !isPda && isLedgerWallet(holder.owner) ? fromLedger(holder.owner, amount) : null;
    const firstMs = exact?.firstTime != null ? exact.firstTime * 1000 : firstMsOf(holder.owner);
    const daysHeld = exact ? exact.daysHeld : Math.max(0, (nowMs - firstMs) / DAY_MS);

    return {
      owner: holder.owner,
      amount,
      sharePct,
      isPda,
      firstMs,
      daysHeld,
      score: exact ? exact.points : amount * daysHeld,
      pdaLabel: isPda ? labelPda(holder, pdaLabels, programDerived) : null,
      ...(ledger ? { exact: Boolean(exact) } : {}),
      ...(isPda ? {} : withLent(holder.owner)),
    };
  });

  const realRows = rows.filter((row) => !row.isPda).sort(compareByScore);
  const pdaRows = rows.filter((row) => row.isPda);
  const realWallets = realRows.length;
  const pdaSupply = pdaRows.reduce((total, row) => total + row.amount, 0);
  const pdaShare = supply ? pdaSupply / supply * 100 : 0;

  // Aggregate program/pool holdings by protocol so the DeFi view shows where rkuSOL actually sits.
  const protocolBuckets = new Map();
  for (const row of pdaRows) {
    if (row.amount <= 0) continue;
    const group = protocolGroupOf(row.pdaLabel);
    const cur = protocolBuckets.get(group) ?? { name: group, amount: 0, accounts: 0, topAmount: -1, topAddress: null };
    cur.amount += row.amount;
    cur.accounts += 1;
    if (row.amount > cur.topAmount) {
      cur.topAmount = row.amount;
      cur.topAddress = row.owner;
    }
    protocolBuckets.set(group, cur);
  }
  const defiProtocols = [...protocolBuckets.values()]
    .map(({ name, amount, accounts, topAddress }) => ({
      name,
      amount,
      sharePct: supply ? (amount / supply) * 100 : 0,
      accounts,
      topAddress,
    }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const defi = {
    defiShare: pdaShare,
    walletShare: supply ? Math.max(0, 100 - pdaShare) : 0,
    defiSupply: pdaSupply,
    walletSupply: Math.max(0, supply - pdaSupply),
    protocols: defiProtocols,
    jupiterLend: holdersData.defiMarket?.jupiterLend ?? null,
    market: holdersData.defiMarket?.market ?? null,
    exponentMarkets: Array.isArray(holdersData.defiMarket?.exponentMarkets) ? holdersData.defiMarket.exponentMarkets : [],
    asOf: holdersData.defiMarket?.asOf ?? null,
  };
  const top10ByAmount = [...rows].sort(compareByAmount).slice(0, 10);
  const top10Share = supply
    ? top10ByAmount.reduce((total, row) => total + row.amount, 0) / supply * 100
    : 0;
  const totalPoints = realRows.reduce((total, row) => total + row.score, 0);
  const dailyPoints = realRows.reduce((total, row) => total + row.amount, 0);

  const holderSizes = SIZE_BUCKETS.map(([min, max]) => {
    const inBucket = realRows.filter((row) => row.amount >= min && (max == null || row.amount < max));
    return { min, max, wallets: inBucket.length, amount: inBucket.reduce((total, row) => total + row.amount, 0) };
  });

  const pieReal = [...realRows].sort(compareByAmount).slice(0, 10);
  const pieRealOwners = new Set(pieReal.map((row) => row.owner));
  const pieOthers = realRows
    .filter((row) => !pieRealOwners.has(row.owner))
    .reduce((total, row) => total + row.amount, 0);
  const pie = {
    labels: [
      ...pieReal.map((row, index) => `${index + 1}. ${row.owner.slice(0, 5)}…${row.owner.slice(-4)}`),
      'Others',
    ],
    amounts: [...pieReal.map((row) => row.amount), pieOthers],
  };

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const dailyTimeline = [];
  const holderTimeline = [];
  let formerHolders = [];
  if (ledger?.daily?.length) {
    // True history: wallets holding and points earned by all wallets (including those who left), per day.
    formerHolders = Object.keys(ledger.owners)
      .filter((owner) => isLedgerWallet(owner) && ledger.owners[owner].balance === '0')
      .map((owner) => ownerSummary(ledger, owner, nowSec))
      .filter((s) => s.points > 0)
      .sort((a, b) => b.points - a.points || a.owner.localeCompare(b.owner))
      .map((s, index) => ({ owner: s.owner, rank: index + 1, points: s.points, daysHeld: s.daysHeld, peak: s.peak, firstMs: s.firstTime * 1000, exitMs: s.lastExit * 1000, ...withLent(s.owner) }));
    for (const day of ledger.daily) {
      holderTimeline.push({ label: day.date, holders: day.wallets });
      dailyTimeline.push({ label: day.date, points: day.points });
    }
    holderTimeline.push({ label: today, holders: realWallets });
    // Today's point uses the same figures as the headline total.
    dailyTimeline.push({ label: today, points: totalPoints + formerHolders.reduce((total, row) => total + row.points, 0) });
  } else {
    // No ledger: estimate from today's holders only (balances assumed constant since first buy).
    const dayCount = Math.max(0, Math.floor((nowMs - launchMs) / DAY_MS));
    for (let day = 0; day <= dayCount; day += 3) {
      const cutoff = launchMs + day * DAY_MS;
      const label = new Date(cutoff).toISOString().slice(0, 10);
      dailyTimeline.push({ label, points: realRows.reduce((total, row) => total + row.amount * Math.max(0, (cutoff - row.firstMs) / DAY_MS), 0) });
      holderTimeline.push({ label, holders: realRows.filter((row) => row.firstMs <= cutoff).length });
    }
  }

  const weekAgo = nowMs - 7 * DAY_MS;
  const newHolders = realRows
    .filter((row) => row.firstMs >= weekAgo)
    .sort(compareByFirstSeenDesc);
  const coverage = {
    found: realRows.filter((row) => row.exact || hasUnixTimestamp(firstSeenData?.[row.owner])).length,
    total: realWallets,
  };
  const formerPoints = formerHolders.reduce((total, row) => total + row.points, 0);
  const ledgerInfo = ledger ? {
    since: ledger.daily?.[0]?.date ?? null,
    transactions: ledger.lastSeq + 1,
    walletsEver: Object.keys(ledger.owners).filter(isLedgerWallet).length,
    formerHolders: formerHolders.length,
    formerLending: formerHolders.filter((row) => row.lent).length,
    formerPoints,
    currentPoints: totalPoints,
    exactRows: realRows.filter((row) => row.exact).length,
    check: ledger.lastCheck ?? null,
    chainBreaks: ledger.chainBreaks?.length ?? 0,
  } : null;
  // Staked YT-rkuSOL on Exponent per personal wallet across all tracked maturities.
  const allYtLedgers = Array.isArray(ytLedgers) && ytLedgers.length
    ? ytLedgers.filter(Boolean)
    : (ytLedger ? [ytLedger] : []);

  const buildYtMarket = (yl) => {
    const maturityMs = yl.maturity * 1000;
    const matured = nowMs >= maturityMs;
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(maturityMs));
    const marketRows = ytHolders(yl, nowSec)
      .filter((row) => isLedgerWallet(row.owner) && row.ytDays > 0)
      .map((row) => ({ owner: row.owner, yt: row.yt, ytDays: row.ytDays, points: row.ytDays * YT_POINTS_PER_DAY, firstMs: row.first * 1000 }))
      .sort((a, b) => b.points - a.points || a.owner.localeCompare(b.owner));
    return {
      id: yl.vault,
      label,
      vault: yl.vault,
      maturityMs,
      matured,
      pointsPerYtDay: YT_POINTS_PER_DAY,
      transactions: yl.transactions,
      check: yl.lastCheck ?? null,
      breaks: yl.breaks.length,
      escrowMismatches: yl.txMismatches.length,
      stakedNow: marketRows.reduce((total, row) => total + row.yt, 0),
      points: marketRows.reduce((total, row) => total + row.points, 0),
      holders: marketRows,
    };
  };

  let yt = null;
  if (allYtLedgers.length === 1) {
    const m = buildYtMarket(allYtLedgers[0]);
    yt = {
      maturityMs: m.maturityMs,
      matured: m.matured,
      pointsPerYtDay: m.pointsPerYtDay,
      transactions: m.transactions,
      check: m.check,
      breaks: m.breaks,
      escrowMismatches: m.escrowMismatches,
      stakedNow: m.stakedNow,
      activeStakedNow: m.matured ? 0 : m.stakedNow,
      points: m.points,
      holders: m.holders,
      markets: [m],
    };
  } else if (allYtLedgers.length > 1) {
    const markets = allYtLedgers.map(buildYtMarket).sort((a, b) => b.maturityMs - a.maturityMs);
    const hasActive = markets.some((m) => !m.matured);
    const combinedByOwner = new Map();
    for (const m of markets) {
      for (const row of m.holders) {
        const cur = combinedByOwner.get(row.owner) ?? {
          owner: row.owner,
          yt: 0,
          maturedYt: 0,
          ytDays: 0,
          points: 0,
          firstMs: row.firstMs,
        };
        if (m.matured) cur.maturedYt += row.yt;
        else cur.yt += row.yt;
        cur.ytDays += row.ytDays;
        cur.points += row.points;
        cur.firstMs = Math.min(cur.firstMs, row.firstMs);
        combinedByOwner.set(row.owner, cur);
      }
    }
    const combinedHolders = [...combinedByOwner.values()]
      .map((row) => ({
        ...row,
        // If no active market exists, fall back to showing total unredeemed YT.
        yt: hasActive ? row.yt : row.yt + row.maturedYt,
      }))
      .sort((a, b) => b.points - a.points || a.owner.localeCompare(b.owner));
    const latest = markets[0];
    const activeMarkets = markets.filter((m) => !m.matured);
    yt = {
      maturityMs: latest.maturityMs,
      matured: !hasActive,
      pointsPerYtDay: YT_POINTS_PER_DAY,
      transactions: markets.reduce((t, m) => t + m.transactions, 0),
      check: {
        positions: markets.reduce((t, m) => t + (m.check?.positions ?? 0), 0),
        mismatches: markets.reduce((t, m) => t + (m.check?.mismatches ?? 0), 0),
      },
      breaks: markets.reduce((t, m) => t + m.breaks, 0),
      escrowMismatches: markets.reduce((t, m) => t + m.escrowMismatches, 0),
      stakedNow: hasActive ? activeMarkets.reduce((t, m) => t + m.stakedNow, 0) : markets.reduce((t, m) => t + m.stakedNow, 0),
      activeStakedNow: activeMarkets.reduce((t, m) => t + m.stakedNow, 0),
      points: markets.reduce((t, m) => t + m.points, 0),
      holders: combinedHolders,
      markets,
    };
  }
  const walletFlows = ledger ? Object.fromEntries([1, 7].map((days) => [`d${days}`, flows(ledger, nowSec, days, isLedgerWallet, lendDepositsSince(lendLedger, nowSec - days * 86_400))])) : null;
  const apyPct = statsSource.latestApy
    ? (Number(statsSource.latestApy) * 100).toFixed(2)
    : null;

  const calculatedStats = {
    supply,
    totalOwners: rows.length,
    realWallets,
    pdaWallets: pdaRows.length,
    pdaShare,
    top10Share,
    officialHolders: statsSource.officialHolders,
    launchDate,
    apyPct,
    // With the ledger, points earned since launch by every wallet: sellers keep what they earned.
    totalPoints: ledger ? totalPoints + formerPoints : totalPoints,
    dailyPoints,
    // LST economics (from Raiku API + CoinGecko)
    tvlLamports: statsSource.tvlLamports,
    tvlSol: statsSource.tvlSol,
    tvlUsd: statsSource.tvlUsd,
    rateSolPerRkuSol: statsSource.rateSolPerRkuSol,
    solPriceUsd: statsSource.solPriceUsd ?? holdersData.solPriceUsd,
    avgApy: statsSource.avgApy,
    // Yield the pool actually paid over the last 30 days, from its rate.
    apy30dPct: realisedApy(Array.isArray(history) ? history : [], 30),
  };

  return {
    ts: holdersData.fetchedAt,
    mint: holdersData.mint,
    ...calculatedStats,
    stats: { ...statsSource, ...calculatedStats },
    pie,
    topHolders: top10ByAmount.map((row, index) => ({ ...row, rank: index + 1 })),
    holderTimeline,
    dailyTimeline,
    newHolders: newHolders.slice(0, 20),
    realRows: realRows.map((row, index) => ({ ...row, rank: index + 1 })),
    // Pools and programs only; the page joins them with realRows for the full holder list.
    programRows: [...pdaRows].sort(compareByAmount),
    history: Array.isArray(history) ? history : [],
    protocolHistory: Array.isArray(protocolHistory) ? protocolHistory : [],
    marketHistory: Array.isArray(marketHistory) ? marketHistory : [],
    lend,
    coverage,
    stakePool: holdersData.stakePool ?? null,
    defi,
    holderSizes,
    yt,
    formerHolders,
    flows: walletFlows,
    ledger: ledgerInfo,
  };
}
