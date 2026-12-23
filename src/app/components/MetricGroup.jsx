import MetricCard from './MetricCard.jsx';
import Tooltip from './Tooltip.jsx';

// Headline figures: open cells under one heavy rule, divided by hairlines.
export default function MetricGroup({ primary = [], secondary = [] }) {
  return <section aria-label="Key figures" className="mt-16 lg:mt-20">
    <div className="rule-top grid grid-cols-2 gap-px bg-rule lg:grid-cols-4">
      {primary.map((metric) => <MetricCard key={metric.label} {...metric} />)}
    </div>
    <dl className="m-0 grid grid-cols-2 gap-px border-b border-t border-rule bg-rule sm:grid-cols-3 xl:grid-cols-6">
      {secondary.map((metric, i) => <div key={metric.label} className={`min-w-0 bg-surface py-5 pr-4 ${i % 6 ? 'xl:pl-5' : ''} ${i % 3 ? 'sm:max-xl:pl-5' : ''} ${i % 2 ? 'max-sm:pl-4' : ''}`}>
        <dt className="label">{metric.hint ? <Tooltip label={metric.label} hint={metric.hint} placement="bottom" /> : metric.label}</dt>
        <dd className="m-0 mt-2 text-[20px] font-medium leading-tight tracking-[-0.012em] text-ink">{metric.value}</dd>
        {metric.detail ? <dd className="m-0 mt-1 text-[13px] text-muted">{metric.detail}</dd> : null}
      </div>)}
    </dl>
  </section>;
}
