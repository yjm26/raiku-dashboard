import { useState } from 'react';
import ChartCard, { EmptyChart } from './ChartCard.jsx';
import TrendChart from './TrendChart.jsx';

const RANGES = [[30, '30D'], [90, '90D'], [0, 'All']];

export default function HolderGrowthChart({ data = [], caption = 'Current wallets by the date they first bought' }) {
  const [days, setDays] = useState(0);
  const sliced = days > 0 && data.length > days ? data.slice(-days) : data;
  const toggle = data.length > 30 ? (
    <div className="inline-flex border border-rule-strong" role="group" aria-label="Holder growth range">
      {RANGES.map(([val, label]) => (
        <button key={label} type="button" aria-pressed={days === val} onClick={() => setDays(val)} className={`px-2.5 py-1 text-[11px] font-mono transition-colors ${days === val ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'}`}>
          {label}
        </button>
      ))}
    </div>
  ) : null;
  return <ChartCard title="Holder growth" caption={caption} aside={toggle}>{sliced.length ? <TrendChart data={sliced} dataKey="holders" unit="wallets" gradientId="raiku-holders-gradient" /> : <EmptyChart />}</ChartCard>;
}
