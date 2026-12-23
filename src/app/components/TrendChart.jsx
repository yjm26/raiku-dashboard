import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCompact, formatNumber } from '../data.js';

export function shortDate(label) {
  const date = new Date(`${label}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(label);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
}

const wholeNumber = (value) => formatNumber(value, { maximumFractionDigits: 0 });

function ChartTooltip({ active, payload, label, unit, format }) {
  if (!active || !payload?.length) return null;
  return <div className="border border-rule-strong bg-surface px-3 py-2 text-[12px] shadow-[0_8px_24px_rgb(34_61_14/0.14)]">
    <p className="m-0 text-muted">{shortDate(label)}</p>
    <p className="m-0 mt-0.5 font-medium tabular-nums text-ink">{format(payload[0].value)}{unit ? ` ${unit}` : ''}</p>
  </div>;
}

// Single-series chart over the snapshot timeline (labels are YYYY-MM-DD).
// "area" fills down from zero for counts; "step" is a bare line for rates that change in steps.
export default function TrendChart({ data, dataKey, unit, variant = 'area', format = wholeNumber, tickFormat = formatCompact, domain, height = 240 }) {
  const tick = { fill: 'var(--chart-tick)', fontSize: 12 };
  const activeDot = { r: 4, fill: 'var(--chart-line)', stroke: 'var(--surface)', strokeWidth: 2 };
  const axes = [
    <CartesianGrid key="grid" stroke="var(--chart-grid)" vertical={false} />,
    <XAxis key="x" dataKey="label" tickFormatter={shortDate} tick={tick} tickLine={false} axisLine={{ stroke: 'var(--rule-strong)' }} tickMargin={10} minTickGap={48} />,
    <YAxis key="y" tickFormatter={tickFormat} domain={domain} tick={tick} tickLine={false} axisLine={false} width={44} tickMargin={6} />,
    <Tooltip key="tip" cursor={{ stroke: 'var(--rule-strong)', strokeWidth: 1 }} content={<ChartTooltip unit={unit} format={format} />} />,
  ];
  return <ResponsiveContainer width="100%" height={height}>
    {variant === 'step'
      ? <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {axes}
        <Line type="stepAfter" dataKey={dataKey} stroke="var(--chart-line)" strokeWidth={2} dot={false} activeDot={activeDot} isAnimationActive={false} />
      </LineChart>
      : <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {axes}
        <Area type="linear" dataKey={dataKey} stroke="var(--chart-line)" strokeWidth={2} fill="var(--accent-soft)" fillOpacity={0.6} activeDot={activeDot} isAnimationActive={false} />
      </AreaChart>}
  </ResponsiveContainer>;
}
