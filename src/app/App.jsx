import { useEffect, useState } from 'react';
import { dailyChange, formatCompact, formatNumber, leaderboardRows, loadDashboardSnapshot } from './data.js';
import AppShell from './components/AppShell.jsx';
import TopBar from './components/TopBar.jsx';
import Hero from './components/Hero.jsx';
import MetricGroup from './components/MetricGroup.jsx';
import SupplySection from './components/SupplySection.jsx';
import HoldersSection from './components/HoldersSection.jsx';
import DefiOverviewCard from './components/DefiOverviewCard.jsx';
import ApyHistory from './components/ApyHistory.jsx';
import StakePoolCard from './components/StakePoolCard.jsx';
import ApyCalculator from './components/ApyCalculator.jsx';
import ProtocolInfo from './components/ProtocolInfo.jsx';
import FaqSection from './components/FaqSection.jsx';
import ClosingPlate from './components/ClosingPlate.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import LoadingState from './components/LoadingState.jsx';

function ErrorState({ error, onRetry }) {
  return <main className="grid min-h-screen place-items-center bg-page px-4 text-ink" aria-busy="false">
    <div className="panel w-full max-w-md p-6" role="alert">
      <h1 className="m-0 text-[18px] font-medium">Couldn&apos;t load the dashboard snapshot</h1>
      <p className="m-0 mt-2 text-[14px] text-muted">{error.message || 'The snapshot could not be loaded right now.'}</p>
      <button className="btn btn-accent mt-5" type="button" onClick={onRetry}>Try again</button>
    </div>
  </main>;
}

// Last 30 daily values of one history field, for the sparklines.
const recent = (history, key) => history.slice(-30).map((entry) => Number(entry?.[key])).filter((value) => value > 0);

export default function App() {
  const [attempt, setAttempt] = useState(0); const [state, setState] = useState({ status: 'loading', snapshot: null, error: null });
  useEffect(() => { let active = true; setState({ status: 'loading', snapshot: null, error: null }); loadDashboardSnapshot().then((snapshot) => { if (active) setState({ status: 'success', snapshot, error: null }); }).catch((error) => { if (active) setState({ status: 'error', snapshot: null, error: error instanceof Error ? error : new Error('Unknown snapshot error.') }); }); return () => { active = false; }; }, [attempt]);
  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={() => setAttempt((value) => value + 1)} />;
  const { snapshot } = state; const stats = snapshot.stats;
  const history = [...(snapshot.history || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const apyValue = Number(stats.apyPct); const apyLabel = stats.apyPct == null || !Number.isFinite(apyValue) ? '—' : `${formatNumber(apyValue, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  const tvlSolValue = Number(stats.tvlSol); const hasTvl = Number.isFinite(tvlSolValue) && tvlSolValue > 0;
  const tvlUsdValue = Number(stats.tvlUsd ?? (tvlSolValue * Number(stats.solPriceUsd)));
  const rateValue = Number(stats.rateSolPerRkuSol); const rateLabel = Number.isFinite(rateValue) && rateValue > 0 ? `${formatNumber(rateValue, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} SOL` : '—';
  // With the ledger, wallets that sold out stay on the leaderboard with the points they earned.
  const pointsRows = snapshot.ledger ? leaderboardRows(snapshot.realRows, snapshot.formerHolders) : snapshot.realRows;
  // Pool and program accounts hold most of the supply but earn no points themselves.
  const programShare = Number(stats.pdaShare);
  const programNote = Number.isFinite(programShare) ? ` (${formatNumber(programShare, { maximumFractionDigits: 0 })}% of supply)` : '';
  // Same measure as the figure above it (with the ledger: all points earned so far, daily).
  const pointsTrend = (snapshot.dailyTimeline || []).slice(snapshot.ledger ? -30 : -12).map((entry) => entry?.points);
  const pointsHint = `Points earned since launch by every wallet: 1 point per rkuSOL per day actually held. Wallets that sold out keep what they earned, so they count here too. Pools and programs${programNote} earn nothing themselves, and rkuSOL a wallet deposits in them stops counting here. An estimate, not an official Raiku figure.`;
  // YT-rkuSOL staked on Exponent, at the boost Exponent lists. Kept out of the total: Polyfeed's official count had none.
  const yt = snapshot.yt; const ytPoints = Number(yt?.points); const ytRate = yt?.pointsPerYtDay ?? 3;
  const ytFmtDate = (ms) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
  const ytMatured = Boolean(yt?.matured ?? (yt?.maturityMs ? Date.now() >= yt.maturityMs : false));
  const ytMarketsCount = Array.isArray(yt?.markets) ? yt.markets.length : 1;
  const ytMaturity = yt?.maturityMs
    ? (ytMatured
      ? ` (matured ${ytFmtDate(yt.maturityMs)})`
      : ytMarketsCount > 1
        ? ` across ${ytMarketsCount} maturities (active market matures ${ytFmtDate(yt.maturityMs)})`
        : ` until the YT matures on ${ytFmtDate(yt.maturityMs)}`)
    : '';
  const ytHint = `Points for YT-rkuSOL staked on Exponent: ${ytRate} per YT per day (the boost Exponent lists)${ytMaturity}. Raiku's official points (Polyfeed) showed no YT when checked, so these aren't in the total.`;
  const primary = [
    { label: 'Supply', value: formatNumber(stats.supply, { maximumFractionDigits: 0 }), unit: 'rkuSOL', detail: 'in circulation', hint: 'Total rkuSOL tokens in circulation, from on-chain token accounts. This is the token count (rkuSOL), not the staked value in SOL.', change: dailyChange(history, 'supply'), changeDigits: 2, trend: recent(history, 'supply') },
    { label: 'TVL', value: hasTvl ? formatNumber(tvlSolValue, { maximumFractionDigits: 0 }) : '—', unit: hasTvl ? 'SOL' : null, detail: Number.isFinite(tvlUsdValue) && tvlUsdValue > 0 ? `≈ $${formatCompact(tvlUsdValue, 2)}` : 'total value locked', hint: 'Total SOL staked via rkuSOL, read from the stake pool account. TVL = supply × rate, so it is in SOL and higher than the supply in rkuSOL.', change: dailyChange(history, 'tvlSol'), trend: recent(history, 'tvlSol') },
    { label: 'Real wallets', value: formatNumber(stats.realWallets, { maximumFractionDigits: 0 }), detail: 'excl. pools and programs', hint: 'Personal wallets only. Addresses controlled by programs (pools, lending markets, vaults, multisigs) are excluded and labeled in the holder table.', change: dailyChange(history, 'realWallets'), trend: recent(history, 'realWallets') },
    { label: 'Total estimated points', value: formatNumber(stats.totalPoints, { maximumFractionDigits: 0 }), detail: Number.isFinite(Number(stats.dailyPoints)) ? `+${formatNumber(stats.dailyPoints, { maximumFractionDigits: 0 })} a day` : 'across active holders', hint: pointsHint, trend: pointsTrend },
  ];
  // Part of the top-10 share that sits in pool and program accounts rather than personal wallets.
  const top10Programs = (snapshot.topHolders || []).filter((row) => row.isPda).reduce((sum, row) => sum + Number(row.sharePct || 0), 0);
  const top10Hint = `Share of supply held by the ten largest accounts.${top10Programs > 0 ? ` ${formatNumber(top10Programs, { maximumFractionDigits: 1 })}% of supply is in pool and program accounts among them (e.g. Jupiter Lend, Exponent, Kamino), which hold rkuSOL for many users.` : ''}`;
  const secondary = [
    { label: stats.stale?.includes('latestApy') ? 'APY, last reading' : 'APY', value: apyLabel, detail: Number(stats.apy30dPct) > 0 ? `${formatNumber(stats.apy30dPct)}% over 30 days` : null, hint: 'The large figure is the latest APY reported by the Raiku staking API. It covers one epoch, so it moves a lot. The 30-day figure is what the pool actually paid, from the growth of its rate.' },
    { label: 'rkuSOL rate', value: rateLabel, hint: 'Exchange rate: 1 rkuSOL = this much SOL, read from the stake pool account. It rises every epoch as rewards are added.' },
    { label: 'Holders', value: formatNumber(stats.totalOwners, { maximumFractionDigits: 0 }), hint: 'Every owner of a rkuSOL token account, including pools and program accounts.' },
    { label: 'Official holders', value: formatNumber(stats.officialHolders, { maximumFractionDigits: 0 }), hint: 'Holder count reported by the Raiku staking API.' },
    { label: 'Top-10 concentration', value: stats.top10Share == null ? '—' : `${formatNumber(stats.top10Share, { maximumFractionDigits: 1 })}%`, hint: top10Hint },
    { label: `YT points (${ytRate}×)`, value: Number.isFinite(ytPoints) ? formatNumber(ytPoints, { maximumFractionDigits: 0 }) : '—', hint: ytHint },
  ];
  return <AppShell>
    <TopBar />
    <main className="app-main min-w-0" aria-busy="false">
      <Hero snapshot={snapshot} rows={pointsRows} />
      <MetricGroup primary={primary} secondary={secondary} />
      {snapshot.protocolHistory?.length || snapshot.topHolders?.length ? <SupplySection snapshot={snapshot} /> : null}
      <HoldersSection snapshot={snapshot} pointsRows={pointsRows} />
      <DefiOverviewCard snapshot={snapshot} />
      <ApyHistory history={history} />
      <StakePoolCard pool={snapshot.stakePool} />
      <ApyCalculator snapshot={snapshot} />
      <div className="section grid gap-x-12 gap-y-24 lg:grid-cols-2"><ProtocolInfo /><FaqSection coverage={snapshot.coverage} snapshot={snapshot} /></div>
      <ClosingPlate />
    </main>
    <SiteFooter mint={snapshot.mint} />
  </AppShell>;
}
