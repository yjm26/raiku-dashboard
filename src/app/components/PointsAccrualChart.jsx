import { useState } from 'react';
import ChartCard, { EmptyChart } from './ChartCard.jsx';
import TrendChart from './TrendChart.jsx';

const RANGES = [[30, '30D'], [90, '90D'], [0, 'All']];

export default function PointsAccrualChart({ data = [], caption = 'Cumulative estimate for current holders' }) {
  const [days, setDays] = useState(0);
  const sliced = days > 0 && data.length > days ? data.slice(-days) : data;
  const toggle = data.length > 30 ? (
    <div className="inline-flex border border-rule-strong" role="group" aria-label="Points accrual range">
      {RANGES.map(([val, label]) => (
        <button key={label} type="button" aria-pressed={days === val} onClick={() => setDays(val)} className={`px-2.5 py-1 text-[11px] font-mono transition-colors ${days === val ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'}`}>
          {label}
        </button>
      ))}
    </div>
  ) : null;
  return <ChartCard title="Points accrual" caption={caption} aside={toggle}>{sliced.length ? <TrendChart data={sliced} dataKey="points" unit="points" gradientId="raiku-points-gradient" /> : <EmptyChart />}</ChartCard>;
}
