import { useEffect, useState } from 'react';
import ExternalLink from './ExternalLink.jsx';
import Tooltip from './Tooltip.jsx';
import { formatAddress, formatCompact, formatNumber } from '../data.js';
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

export default function WalletSearch({ rows = [], allRows = [], includesFormer = false, yt = null, solPriceUsd = null, rateSolPerRkuSol = null }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [protocolHit, setProtocolHit] = useState(null);
  const [searched, setSearched] = useState(false);
  const [copied, setCopied] = useState(false);

  function runSearch(rawQuery, syncUrl = true) {
    const trimmed = String(rawQuery || '').trim();
    if (!trimmed) {
      setResult(null);
      setProtocolHit(null);
      setSearched(false);
      return;
    }
    // A wallet may hold YT without ever holding rkuSOL itself (bought with SOL on Exponent).
    const ytOnly = searchWallet(yt?.holders || [], trimmed);
    const hit = searchWallet(rows, trimmed) ?? (ytOnly ? { owner: ytOnly.owner, amount: 0, daysHeld: 0, score: 0, rank: null } : null);
    if (hit) {
      setResult(hit);
      setProtocolHit(null);
    } else {
      setResult(null);
      setProtocolHit(findProtocolAccount(allRows, trimmed));
    }
    setSearched(true);
    setCopied(false);

    if (syncUrl && typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('wallet', hit?.owner || trimmed);
        window.history.replaceState({}, '', url.toString());
      } catch {}
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('wallet');
    if (param) {
      setQuery(param);
      runSearch(param, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(event) {
    event.preventDefault();
    runSearch(query, true);
  }

  function copyShareLink(owner) {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('wallet', owner);
      navigator.clipboard?.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  const ytRow = result && yt ? yt.holders.find((row) => row.owner === result.owner) : null;
  const rankHint = includesFormer
    ? 'Among personal wallets since launch, including wallets that left. Other leaderboards may count a different set.'
    : 'Among current personal wallets, by estimated points. Other leaderboards may count a different set.';
  const percentile = result?.rank && rows.length > 0 ? (result.rank / rows.length) * 100 : null;
  const rkuUsdPrice = Number.isFinite(Number(solPriceUsd)) && Number.isFinite(Number(rateSolPerRkuSol))
    ? Number(solPriceUsd) * Number(rateSolPerRkuSol)
    : null;
  const balanceUsd = result && rkuUsdPrice && result.amount > 0 ? result.amount * rkuUsdPrice : null;

  const figures = result ? [
    ['Rank', result.rank ? `#${result.rank}` : '—', false, rankHint, percentile != null ? `Top ${formatNumber(percentile, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : null],
    ['Wallet', formatAddress(result.owner, 6, 6), true],
    ['Balance', `${formatNumber(result.amount)} rkuSOL`, false, null, balanceUsd != null ? `≈ $${formatCompact(balanceUsd, 2)}` : null],
    ['Days held', formatNumber(result.daysHeld, { maximumFractionDigits: 1 })],
    ['Estimated points', formatNumber(result.score, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), false, "1 point per rkuSOL per day, counted up to this snapshot (see 'Data as of'). Polyfeed's card updates less often, so this is usually a little ahead of it."],
    result.exitMs ? ['Left on', leftOn(result.exitMs)] : ['Daily points', `+${formatNumber(result.amount)}`],
    ...(ytRow ? [
      ['YT staked', `${formatNumber(ytRow.yt)} YT`, false, 'YT-rkuSOL this wallet has staked on Exponent now.', ytRow.maturedYt > 0 ? `+${formatNumber(ytRow.maturedYt, { maximumFractionDigits: 0 })} matured` : null],
      ['YT points', formatNumber(ytRow.points, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), false, `Estimate: ${yt.pointsPerYtDay} points per staked YT per day, the Raiku boost Exponent lists for YT. Raiku's official points (Polyfeed) showed no YT when checked, so these aren't included in Estimated points or Rank.`],
    ] : []),
  ] : [];

  return <section className="panel mt-10 p-4 sm:p-6" aria-labelledby="lookup-title">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-8">
      <div className="shrink-0 lg:w-60">
        <h2 id="lookup-title" className="m-0 text-[19px] font-medium leading-tight tracking-[-0.012em] text-ink">Look up a wallet</h2>
        <p className="m-0 mt-0.5 text-[13px] text-muted">Rank, balance and estimated points</p>
      </div>
      <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row" role="search">
        <label className="sr-only" htmlFor="wallet-lookup-input">Wallet address</label>
        <input id="wallet-lookup-input" className="field min-w-0 font-mono text-[13px] sm:flex-1" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Paste a wallet or protocol address" autoComplete="off" spellCheck={false} />
        <button className="btn btn-accent shrink-0" type="submit">Search wallet</button>
      </form>
    </div>
    {searched && (result
      ? <div className="mt-4" role="status">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <ExternalLink href={`https://solscan.io/account/${result.owner}`} className="label font-mono underline-offset-4 hover:underline">
            {result.owner}
          </ExternalLink>
          <button type="button" onClick={() => copyShareLink(result.owner)} className="btn h-7 px-2.5 text-[12px]">
            {copied ? 'Link copied' : 'Copy share link'}
          </button>
        </div>
        <dl className={`m-0 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule ${figures.length > 6 ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-6'}`}>
          {figures.map(([label, value, mono, hint, sub]) => <div className="min-w-0 bg-surface px-4 py-3" key={label}>
            <dt className="label">{hint ? <Tooltip label={label} hint={hint} floating /> : label}</dt>
            <dd className={`m-0 mt-1 truncate text-[15px] font-medium tabular-nums text-ink ${mono ? 'font-mono text-[14px]' : ''}`}>{value}</dd>
            {sub ? <dd className="m-0 mt-0.5 truncate text-[12px] tabular-nums text-muted">{sub}</dd> : null}
          </div>)}
        </dl>
      </div>
      : protocolHit
        ? <div className="mt-4" role="status">
          <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden border border-rule bg-rule sm:grid-cols-4">
            <div className="min-w-0 bg-surface px-4 py-3">
              <dt className="label">Account type</dt>
              <dd className="m-0 mt-1 truncate text-[15px] font-medium text-ink">Protocol / Program</dd>
            </div>
            <div className="min-w-0 bg-surface px-4 py-3">
              <dt className="label">Label</dt>
              <dd className="m-0 mt-1 truncate text-[15px] font-medium text-ink">
                <ExternalLink href={`https://solscan.io/account/${protocolHit.owner}`} icon={false} className="text-ink underline-offset-4 hover:underline">
                  {protocolHit.pdaLabel || 'Program account'}
                </ExternalLink>
              </dd>
            </div>
            <div className="min-w-0 bg-surface px-4 py-3">
              <dt className="label">Balance</dt>
              <dd className="m-0 mt-1 truncate text-[15px] font-medium tabular-nums text-ink">{formatNumber(protocolHit.amount)} rkuSOL</dd>
            </div>
            <div className="min-w-0 bg-surface px-4 py-3">
              <dt className="label">Share of supply</dt>
              <dd className="m-0 mt-1 truncate text-[15px] font-medium tabular-nums text-ink">{formatNumber(protocolHit.sharePct, { maximumFractionDigits: 2 })}%</dd>
              <dd className="m-0 mt-0.5 text-[12px] text-muted">Not eligible for points</dd>
            </div>
          </dl>
        </div>
        : <div className="mt-4 rounded-lg border border-rule bg-surface-muted px-4 py-3" role="status">
          <p className="m-0 text-[14px] text-ink">No matching wallet found in this snapshot.</p>
          <p className="m-0 mt-1 text-[13px] text-muted">{includesFormer
            ? 'No personal wallet with rkuSOL history since launch matches that address. Pools and program accounts are not listed here.'
            : 'The wallet may have unstaked or moved its rkuSOL, or the address belongs to a pool or program. Only current holders are tracked.'}</p>
        </div>)}
  </section>;
}
