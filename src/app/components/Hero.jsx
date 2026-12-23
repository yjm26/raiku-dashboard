import { useEffect, useRef } from 'react';
import SlotGrid from './SlotGrid.jsx';
import { LookupForm, LookupResult, useWalletLookup } from './WalletLookup.jsx';
import { supplyNow } from '../supply.js';

export function snapshotAge(timestamp, now = Date.now()) {
  const date = new Date(timestamp ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(date);
  const minutes = Math.round((now - date.getTime()) / 60_000);
  const age = minutes < 2 ? 'just now' : minutes < 60 ? `${minutes}m ago` : minutes < 48 * 60 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
  return `Data as of ${day}, ${time} UTC · ${age}${minutes > 24 * 60 ? ' · update is late' : ''}`;
}

export default function Hero({ snapshot, rows }) {
  const lookup = useWalletLookup({ rows, allRows: snapshot.allRows, yt: snapshot.yt });
  const groups = supplyNow(snapshot);
  const asOf = snapshotAge(snapshot.ts);
  // Bring a new result into view when it lands below the fold (always the case on phones).
  const result = useRef(null);
  useEffect(() => {
    const box = lookup.found && result.current?.getBoundingClientRect();
    if (box && box.bottom > window.innerHeight) result.current.scrollIntoView?.({ block: 'start' });
  }, [lookup.found]);
  return <section aria-labelledby="dashboard-title" className={`grid gap-x-12 gap-y-14 pt-12 lg:pt-[72px] ${groups ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)]' : ''}`}>
    <div className="flex min-w-0 flex-col justify-center">
      <h1 id="dashboard-title" className="h1">Who holds <em className="font-light">rkuSOL.</em></h1>
      <p className="lede mt-6 max-w-[520px]">Every wallet&apos;s balance and estimated points, and where the rest of the supply sits. Rebuilt from all rkuSOL transactions since launch.</p>
      <div className="mt-9 max-w-[560px]"><LookupForm lookup={lookup} /></div>
      {asOf ? <p className="label m-0 mt-4">{asOf}</p> : null}
    </div>
    {groups ? <div className="order-last min-w-0 lg:order-none lg:pt-1"><SlotGrid groups={groups} /></div> : null}
    {lookup.found ? <div ref={result} className={groups ? 'lg:col-span-2' : ''}>
      <LookupResult lookup={lookup} rows={rows} yt={snapshot.yt} includesFormer={Boolean(snapshot.ledger)} solPriceUsd={snapshot.stats.solPriceUsd} rateSolPerRkuSol={snapshot.stats.rateSolPerRkuSol} snapshotTime={snapshot.ts} />
    </div> : null}
  </section>;
}
