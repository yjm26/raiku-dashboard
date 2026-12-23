import { useState } from 'react';
import ExternalLink from './ExternalLink.jsx';
import Switch from './Switch.jsx';
import Tooltip from './Tooltip.jsx';
import { formatAddress, formatNumber } from '../data.js';

const signed = (value) => `${value >= 0 ? '+' : '−'}${formatNumber(Math.abs(value))}`;

// Personal-wallet flows from the holder ledger: who joined, who sold out, who moved into lending.
export default function HolderFlowsCard({ flows }) {
  const [range, setRange] = useState('d7');
  const f = flows[range];
  const movers = [...f.topIn.slice(0, 4), ...f.topOut.slice(0, 4)];
  const figures = [
    ['Joined', f.joined.count, signed(f.joined.amount), 'Wallets that held no rkuSOL at the start of the period and hold some now.'],
    ['Left', f.exited.count, signed(-f.exited.amount), 'Wallets that held rkuSOL at the start of the period and hold none now. Wallets that moved it into Jupiter Lend are counted there instead.'],
    ...(f.lent ? [['Moved to Lend', f.lent.count, `${formatNumber(f.lent.amount)} rkuSOL`, 'Wallets that put more rkuSOL into Jupiter Lend than they took out over the period. They still own it.']] : []),
    ['Net change', signed(f.net), 'rkuSOL in wallets', 'Combined change in the rkuSOL held by personal wallets over the period.'],
  ];

  return <section className="min-w-0" aria-labelledby="flows-title">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h3 id="flows-title" className="h3">Holder flows</h3>
      <Switch label="Period" value={range} onChange={setRange} options={[['d1', '1 day'], ['d7', '7 days']]} />
    </header>
    <dl className="rule-top m-0 grid grid-cols-2 gap-x-6">
      {figures.map(([label, value, detail, hint]) => <div key={label} className="min-w-0 border-b border-rule py-4">
        <dt className="label"><Tooltip label={label} hint={hint} placement="bottom" /></dt>
        <dd className="m-0 mt-2 text-[24px] font-medium leading-tight tabular-nums tracking-[-0.02em] text-ink">{value}</dd>
        <dd className={`m-0 mt-1 text-[13px] tabular-nums ${label === 'Left' ? 'text-[var(--flow-out)]' : 'text-muted'}`}>{detail}</dd>
      </div>)}
    </dl>
    <p className="label m-0 mt-7 border-b border-rule pb-2.5">Biggest changes in wallet balances</p>
    {movers.length ? <ol className="m-0 list-none p-0">
      {movers.map((m) => <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-rule py-2.5 text-[14px]" key={m.owner}>
        <span className="flex min-w-0 items-center gap-2"><ExternalLink href={`https://solscan.io/account/${m.owner}`} icon={false} className="truncate font-mono text-[13px] text-ink underline-offset-4 hover:underline">{formatAddress(m.owner)}</ExternalLink>{m.lent ? <span className="tag">into Lend</span> : null}</span>
        <span className={`tabular-nums ${m.change >= 0 ? 'text-[var(--flow-in)]' : 'text-[var(--flow-out)]'}`}>{signed(m.change)}</span>
      </li>)}
    </ol> : <p className="m-0 mt-3 text-[14px] text-muted">No wallet balance changes in this period.</p>}
  </section>;
}
