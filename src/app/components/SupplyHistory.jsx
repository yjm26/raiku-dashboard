import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Swatch from './Swatch.jsx';
import Switch from './Switch.jsx';
import { shortDate } from './TrendChart.jsx';
import { formatCompact, formatNumber } from '../data.js';
import { GROUPS, biggestDay, supplySeries, totalOf } from '../supply.js';

const pct = (value) => `${formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const whole = (value) => formatNumber(value, { maximumFractionDigits: 0 });

// The same fills as the slots, as SVG patterns.
const Fills = () => <defs>
  <pattern id="supply-exponent" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="var(--page)" /><circle cx="2" cy="2" r="1.25" fill="var(--ink)" /></pattern>
  <pattern id="supply-kamino" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="var(--page)" /><circle cx="2" cy="2" r="0.85" fill="var(--dot)" /></pattern>
</defs>;
const FILL = { lend: 'var(--ink)', exponent: 'url(#supply-exponent)', kamino: 'url(#supply-kamino)', other: 'var(--tone-other)', wallets: 'var(--accent-soft)' };

function DayTooltip({ active, payload }) {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  const total = totalOf(day.amounts);
  return <div className="border border-rule-strong bg-surface px-3 py-2.5 text-[12px] shadow-[0_8px_24px_rgb(34_61_14/0.14)]">
    <p className="m-0 mb-1.5 text-muted">{shortDate(day.label)}</p>
    <table className="border-collapse tabular-nums text-ink"><tbody>
      {[...GROUPS].reverse().map(({ key, name }) => <tr key={key}>
        <td className="py-0.5 pr-2"><Swatch group={key} /></td>
        <th scope="row" className="py-0.5 pr-4 text-left font-normal">{name}</th>
        <td className="py-0.5 pr-3 text-right">{whole(day.amounts[key])}</td>
        <td className="py-0.5 text-right text-muted">{pct(day.amounts[key] / total * 100)}</td>
      </tr>)}
    </tbody></table>
  </div>;
}

// Supply by protocol, one stacked band per group, for every day on record.
export default function SupplyHistory({ history }) {
  const [unit, setUnit] = useState('amount');
  const [days, setDays] = useState(0);
  const all = useMemo(() => supplySeries(history), [history]);
  const series = days > 0 ? all.slice(-days) : all;
  if (all.length < 2) return null;

  const latest = all.at(-1);
  const share = unit === 'share';
  const data = series.map((day) => {
    const total = totalOf(day);
    const row = { label: day.label, amounts: day };
    for (const { key } of GROUPS) row[key] = share ? day[key] / total * 100 : day[key];
    return row;
  });
  const jump = biggestDay(series, 'lend');
  const showJump = jump && jump.gain > totalOf(latest) * 0.1;

  return <figure className="m-0">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <dl className="m-0 flex flex-wrap gap-x-7 gap-y-3">
        {GROUPS.map(({ key, name }) => <div key={key}>
          <dt className="flex items-center gap-2 text-[13px] text-muted"><Swatch group={key} className={`h-2.5 w-2.5 ${key === 'wallets' ? 'bg-accent-soft' : ''}`} />{name}</dt>
          <dd className="m-0 mt-1 text-[20px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{pct(latest[key] / totalOf(latest) * 100)}</dd>
        </div>)}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Switch label="Unit" value={unit} onChange={setUnit} options={[['amount', 'rkuSOL'], ['share', 'Share']]} />
        <Switch label="Period" value={days} onChange={setDays} options={[[30, '30D'], [90, '90D'], [0, 'All']]} />
      </div>
    </div>
    <div className="h-[300px] sm:h-[380px]" role="img" aria-label={`rkuSOL supply by protocol from ${shortDate(all[0].label)} to ${shortDate(latest.label)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 22, right: 1, left: 0, bottom: 0 }}>
          <Fills />
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="label" tickFormatter={shortDate} tick={{ fill: 'var(--chart-tick)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--rule-strong)' }} tickMargin={10} minTickGap={56} />
          <YAxis domain={share ? [0, 100] : [0, 'auto']} ticks={share ? [0, 25, 50, 75, 100] : undefined} tickFormatter={share ? (v) => `${v}%` : (v) => formatCompact(v, 0)} tick={{ fill: 'var(--chart-tick)', fontSize: 12 }} tickLine={false} axisLine={false} width={46} tickMargin={6} />
          <Tooltip content={<DayTooltip />} cursor={{ stroke: 'var(--ink)', strokeWidth: 1 }} isAnimationActive={false} />
          {GROUPS.map(({ key }) => <Area key={key} dataKey={key} stackId="supply" type="linear" stroke="var(--page)" strokeWidth={1.5} fill={FILL[key]} fillOpacity={1} activeDot={false} isAnimationActive={false} />)}
          {showJump ? <ReferenceLine x={jump.label} stroke="var(--ink)" strokeDasharray="3 3" label={{ value: `${shortDate(jump.label)}: +${whole(jump.gain)} into Jupiter Lend`, position: 'insideTopRight', offset: -18, fill: 'var(--ink)', fontSize: 12, fontFamily: 'var(--font-mono)', textAnchor: 'end' }} /> : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </figure>;
}
