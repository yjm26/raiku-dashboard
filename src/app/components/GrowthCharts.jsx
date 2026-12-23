import { useState } from 'react';
import Switch from './Switch.jsx';
import TrendChart from './TrendChart.jsx';

const RANGES = [[30, '30D'], [90, '90D'], [0, 'All']];

export function EmptyChart() {
  return <div className="grid h-[240px] place-items-center text-[14px] text-muted" role="status">No timeline in this snapshot.</div>;
}

export function ChartBlock({ id, title, caption, data = [], dataKey, unit }) {
  const [days, setDays] = useState(0);
  const shown = days > 0 ? data.slice(-days) : data;
  return <section className="min-w-0" aria-labelledby={id}>
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 id={id} className="h3">{title}</h3>
        {caption ? <p className="m-0 mt-1.5 text-[14px] text-muted">{caption}</p> : null}
      </div>
      {data.length > 30 ? <Switch label={`${title} period`} value={days} onChange={setDays} options={RANGES} /> : null}
    </header>
    {shown.length ? <TrendChart data={shown} dataKey={dataKey} unit={unit} /> : <EmptyChart />}
  </section>;
}

// With the holder ledger the charts are true history; without it they are estimates from today's holders.
export default function GrowthCharts({ snapshot }) {
  const exact = Boolean(snapshot.ledger);
  return <>
    <ChartBlock id="holder-growth-title" title="Wallets holding" caption={exact ? 'Personal wallets with a balance, each day' : 'Current wallets by the date they first bought'} data={snapshot.holderTimeline} dataKey="holders" unit="wallets" />
    <ChartBlock id="points-growth-title" title="Points earned" caption={exact ? 'All wallets since launch, including wallets that left' : 'Cumulative estimate for current holders'} data={snapshot.dailyTimeline} dataKey="points" unit="points" />
  </>;
}
