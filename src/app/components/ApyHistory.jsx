import { useState } from 'react';
import SectionHeader from './SectionHeader.jsx';
import TrendChart from './TrendChart.jsx';
import { EmptyChart } from './ChartCard.jsx';
import { apySeries, formatCompact, formatNumber, historySeries } from '../data.js';

const pct = (value) => `${formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const tickPct = (value) => `${formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const whole = (value) => formatNumber(value, { maximumFractionDigits: 0 });
const rateFmt = (value) => `${formatNumber(value, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} SOL`;
const tickRate = (value) => formatNumber(value, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const RANGES = [[30, '30D'], [90, '90D'], [0, 'All']];

const METRICS = [
  { id: 'apy', label: 'APY', variant: 'step', unit: '', format: pct, tickFormat: tickPct, domain: ['auto', 'auto'], statMode: 'avg', series: (h) => apySeries(h).map((d) => ({ label: d.label, value: d.apy })) },
  { id: 'tvlSol', label: 'TVL (SOL)', variant: 'area', unit: 'SOL', format: whole, tickFormat: formatCompact, domain: ['auto', 'auto'], statMode: 'change', series: (h) => historySeries(h, 'tvlSol') },
  { id: 'supply', label: 'Supply', variant: 'area', unit: 'rkuSOL', format: whole, tickFormat: formatCompact, domain: ['auto', 'auto'], statMode: 'change', series: (h) => historySeries(h, 'supply') },
  { id: 'rate', label: 'Rate', variant: 'step', unit: '', format: rateFmt, tickFormat: tickRate, domain: ['auto', 'auto'], statMode: 'change', series: (h) => historySeries(h, 'rate') },
];

export default function ApyHistory({ history = [] }) {
  const [metricId, setMetricId] = useState('apy');
  const [days, setDays] = useState(0);

  const available = METRICS.filter((m) => m.id === 'apy' || m.series(history).length > 1);
  const metric = available.find((m) => m.id === metricId) || METRICS[0];
  const fullData = metric.series(history);
  const data = days > 0 && fullData.length > days ? fullData.slice(-days) : fullData;

  const latest = data.at(-1)?.value ?? null;
  const first = data[0]?.value ?? null;
  const average = data.length ? data.reduce((sum, point) => sum + point.value, 0) / data.length : null;
  const delta = latest != null && first != null && data.length > 1 ? latest - first : null;

  const formatDelta = (d) => {
    if (d == null) return '—';
    const sign = d >= 0 ? '+' : '−';
    const abs = Math.abs(d);
    if (metric.id === 'rate') return `${sign}${formatNumber(abs, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} SOL`;
    return `${sign}${whole(abs)}${metric.unit ? ` ${metric.unit}` : ''}`;
  };

  const figures = metric.statMode === 'avg'
    ? [
        ['Latest', latest == null ? '—' : metric.format(latest)],
        [`${data.length}-day average`, average == null ? '—' : metric.format(average)],
      ]
    : [
        ['Latest', latest == null ? '—' : `${metric.format(latest)}${metric.unit ? ` ${metric.unit}` : ''}`],
        [`${data.length}-day change`, formatDelta(delta)],
      ];

  return (
    <section id="history" className="mt-20 sm:mt-24" aria-labelledby="apy-history-title">
      <SectionHeader
        id="apy-history-title"
        title={available.length > 1 ? 'Historical trends' : 'APY history'}
        aside="Daily snapshots from the Raiku staking API and on-chain supply"
      />
      <div className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3">
            {figures.map(([label, value]) => (
              <div key={label}>
                <dt className="label">{label}</dt>
                <dd className="m-0 mt-2 text-[24px] font-medium tabular-nums tracking-[-0.02em] text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            {available.length > 1 ? (
              <div className="inline-flex border border-rule-strong" role="tablist" aria-label="Historical metric">
                {available.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={metric.id === m.id}
                    onClick={() => setMetricId(m.id)}
                    className={`px-3 py-1.5 text-[12px] font-medium transition-colors ${metric.id === m.id ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : null}
            {fullData.length > 30 ? (
              <div className="inline-flex border border-rule-strong" role="group" aria-label="History range">
                {RANGES.map(([val, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={days === val}
                    onClick={() => setDays(val)}
                    className={`px-2.5 py-1.5 font-mono text-[11px] transition-colors ${days === val ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div className="mt-5">
          {data.length > 1 ? (
            <TrendChart
              data={data}
              dataKey="value"
              unit={metric.unit}
              gradientId={`raiku-history-${metric.id}`}
              variant={metric.variant}
              format={metric.format}
              tickFormat={metric.tickFormat}
              domain={metric.domain}
            />
          ) : (
            <EmptyChart />
          )}
        </div>
      </div>
    </section>
  );
}
