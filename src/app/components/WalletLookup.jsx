import { useEffect, useState } from 'react';
import ExternalLink from './ExternalLink.jsx';
import RankCard from './RankCard.jsx';
import Tooltip from './Tooltip.jsx';
import { formatAddress, formatCompact, formatNumber } from '../data.js';
import { topPercent } from '../rank-card.js';
import { searchWallet } from './app-state.js';

const leftOn = (ms) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));

function findProtocolAccount(allRows = [], query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const pdas = allRows.filter((r) => r.isPda);
  return pdas.find((r) => String(r.owner).toLowerCase() === q)
    || pdas.find((r) => String(r.owner).toLowerCase().startsWith(q) || String(r.owner).toLowerCase().endsWith(q))
    || pdas.find((r) => String(r.pdaLabel || '').toLowerCase().includes(q))
    || null;
}

// Search state for the lookup form and its result, which sit in different places on the page.
// ?wallet=… opens the page with that wallet's result.
export function useWalletLookup({ rows = [], allRows = [], yt = null }) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null);

  function runSearch(rawQuery, syncUrl = true) {
    const trimmed = String(rawQuery || '').trim();
    if (!trimmed) { setFound(null); return; }
    // A wallet may hold YT without ever holding rkuSOL itself (bought with SOL on Exponent).
    const ytOnly = searchWallet(yt?.holders || [], trimmed);
    const wallet = searchWallet(rows, trimmed) ?? (ytOnly ? { owner: ytOnly.owner, amount: 0, daysHeld: 0, score: 0, rank: null } : null);
    setFound({ wallet, protocol: wallet ? null : findProtocolAccount(allRows, trimmed) });
    if (syncUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('wallet', wallet?.owner || trimmed);
      window.history.replaceState({}, '', url.toString());
    }
  }

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('wallet');
    if (param) {
      setQuery(param);
      runSearch(param, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { query, setQuery, found, runSearch };
}

export function LookupForm({ lookup }) {
  return <form onSubmit={(event) => { event.preventDefault(); lookup.runSearch(lookup.query); }} className="flex min-w-0 flex-col gap-2 sm:flex-row" role="search">
    <label className="sr-only" htmlFor="wallet-lookup-input">Wallet address</label>
    <input id="wallet-lookup-input" className="field h-12 min-w-0 font-mono text-[14px] sm:flex-1" value={lookup.query} onChange={(e) => lookup.setQuery(e.target.value)} placeholder="Wallet address" autoComplete="off" spellCheck={false} />
    <button className="btn btn-accent h-12 shrink-0" type="submit">Look up wallet</button>
  </form>;
}

function Figures({ items, className = '' }) {
  return <dl className={`rule-top m-0 grid grid-cols-2 gap-x-6 ${className}`}>
    {items.map(({ label, value, hint, sub }) => <div className="min-w-0 border-b border-rule py-4" key={label}>
      <dt className="label">{hint ? <Tooltip label={label} hint={hint} floating /> : label}</dt>
      <dd className="m-0 mt-1.5 text-[20px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{value}</dd>
      {sub ? <dd className="m-0 mt-1 text-[13px] tabular-nums text-muted">{sub}</dd> : null}
    </div>)}
  </dl>;
}

function walletFigures({ wallet, rows, yt, includesFormer, rkuUsd }) {
  const ytRow = yt?.holders?.find((row) => row.owner === wallet.owner);
  const usd = (amount) => (rkuUsd && amount > 0 ? `≈ $${formatCompact(amount * rkuUsd, 2)}` : null);
  return [
    {
      label: 'Rank', value: wallet.rank ? `#${formatNumber(wallet.rank, { maximumFractionDigits: 0 })}` : '—',
      sub: wallet.rank && rows.length ? `Top ${topPercent(wallet.rank, rows.length)}%` : null,
      hint: includesFormer
        ? 'Among personal wallets since launch, including wallets that left. Other leaderboards may count a different set.'
        : 'Among current personal wallets, by estimated points. Other leaderboards may count a different set.',
    },
    { label: 'Estimated points', value: formatNumber(wallet.score, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sub: wallet.exitMs ? null : `+${formatNumber(wallet.amount)} a day`, hint: "1 point per rkuSOL per day, counted up to this snapshot (see 'Data as of'). Polyfeed's card updates less often, so this is usually a little ahead of it." },
    { label: 'Balance', value: `${formatNumber(wallet.amount)} rkuSOL`, sub: usd(wallet.amount) },
    ...(wallet.lent ? [{ label: 'In Jupiter Lend', value: `${formatNumber(wallet.lent)} rkuSOL`, sub: usd(wallet.lent), hint: "rkuSOL this wallet deposited as collateral. It still belongs to the wallet, but it isn't in its balance, and the points shown here don't count it." }] : []),
    { label: 'Days held', value: formatNumber(wallet.daysHeld, { maximumFractionDigits: 1 }) },
    ...(wallet.exitMs ? [{ label: wallet.lent ? 'Moved out on' : 'Left on', value: leftOn(wallet.exitMs) }] : []),
    ...(ytRow ? [
      { label: 'YT staked', value: `${formatNumber(ytRow.yt)} YT`, hint: 'YT-rkuSOL this wallet has staked on Exponent now.', sub: ytRow.maturedYt > 0 ? `+${formatNumber(ytRow.maturedYt, { maximumFractionDigits: 0 })} matured` : null },
      { label: 'YT points', value: formatNumber(ytRow.points, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), hint: `Estimate: ${yt.pointsPerYtDay} points per staked YT per day, the Raiku boost Exponent lists for YT. Raiku's official points (Polyfeed) showed no YT when checked, so these aren't included in Estimated points or Rank.` },
    ] : []),
  ];
}

export function LookupResult({ lookup, rows = [], yt = null, includesFormer = false, solPriceUsd = null, rateSolPerRkuSol = null, snapshotTime = null }) {
  const { found } = lookup;
  if (!found) return null;
  const { wallet, protocol } = found;
  const rkuUsd = Number(solPriceUsd) > 0 && Number(rateSolPerRkuSol) > 0 ? Number(solPriceUsd) * Number(rateSolPerRkuSol) : null;

  if (wallet) {
    return <div role="status" className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      <div className="min-w-0">
        <h2 className="h3">Wallet {formatAddress(wallet.owner, 4, 4)}</h2>
        <p className="m-0 mb-5 mt-2"><ExternalLink href={`https://solscan.io/account/${wallet.owner}`} className="label break-all underline-offset-4 hover:underline">{wallet.owner}</ExternalLink></p>
        <Figures items={walletFigures({ wallet, rows, yt, includesFormer, rkuUsd })} />
      </div>
      {wallet.rank ? <RankCard wallet={wallet} total={rows.length} snapshotTime={snapshotTime} /> : null}
    </div>;
  }
  if (protocol) {
    return <div role="status">
      <h2 className="h3">{protocol.pdaLabel || 'Program account'}</h2>
      <p className="m-0 mb-5 mt-2"><ExternalLink href={`https://solscan.io/account/${protocol.owner}`} className="label break-all underline-offset-4 hover:underline">{protocol.owner}</ExternalLink></p>
      <Figures className="lg:grid-cols-4" items={[
        { label: 'Account type', value: 'Protocol / Program' },
        { label: 'Balance', value: `${formatNumber(protocol.amount)} rkuSOL` },
        { label: 'Share of supply', value: `${formatNumber(protocol.sharePct, { maximumFractionDigits: 2 })}%` },
        { label: 'Points', value: '—', sub: "Programs don't earn points" },
      ]} />
    </div>;
  }
  return <div role="status" className="rule-top pt-4">
    <p className="m-0 text-[17px] text-ink">No wallet matches that address.</p>
    <p className="m-0 mt-1 text-[15px] text-muted">{includesFormer
      ? 'It has never held rkuSOL or staked its YT. Check the address, or paste it again in full.'
      : 'The wallet may have moved its rkuSOL. Only current holders are tracked.'}</p>
  </div>;
}
