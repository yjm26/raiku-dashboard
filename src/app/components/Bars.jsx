// Flat bars cut into blocks, like the slots at the top of the page. Every bar carries its own figure,
// so the length only has to show the comparison.
export function Bar({ parts, height = 'h-9', className = '' }) {
  return <span className={`blocks flex min-w-0 ${height} ${className}`} aria-hidden="true">
    {parts.map(({ width, fill }, i) => <span key={i} className={`block h-full ${fill}`} style={{ width: `${Math.max(0, width) * 100}%` }} />)}
  </span>;
}

/** Rows of { label, note, value, text, fill } on one scale that starts at zero. */
export default function Bars({ title, hint, rows, max }) {
  const top = max ?? Math.max(...rows.map((row) => row.value), 0);
  return <figure className="m-0 min-w-0">
    <figcaption className="label mb-3">{hint ?? title}</figcaption>
    <ul className="m-0 grid list-none gap-3.5 p-0">
      {rows.map((row) => <li key={row.label} className="min-w-0">
        <span className="mb-1 flex items-baseline justify-between gap-3 text-[14px]">
          <span className="min-w-0 text-ink">{row.label}{row.note ? <span className="text-muted"> {row.note}</span> : null}</span>
          <span className="shrink-0 text-[17px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{row.text}</span>
        </span>
        <span className="block bg-[var(--track)]"><Bar height="h-5" parts={[{ width: top > 0 ? row.value / top : 0, fill: row.fill ?? 'fill-other' }]} /></span>
      </li>)}
    </ul>
  </figure>;
}

/** One bar split into named parts that add up to `total`. */
export function Split({ title, total, parts }) {
  return <figure className="m-0 min-w-0">
    <figcaption className="label mb-3">{title}</figcaption>
    <Bar height="h-12" parts={parts.map((part) => ({ width: part.value / total, fill: part.fill }))} />
    <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-5 p-0">
      {parts.map((part) => <li key={part.label} className="flex min-w-0 gap-2.5">
        <span className={`${part.fill} mt-1.5 block h-2.5 w-2.5 shrink-0`} aria-hidden="true" />
        <span className="min-w-0"><span className="block text-[17px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{part.text}</span><span className="mt-0.5 block text-[13px] leading-[1.4] text-muted">{part.label}</span></span>
      </li>)}
    </ul>
  </figure>;
}

/** How far a price can fall before a line is reached. */
export function PriceRoom({ title, limit, now, limitText, nowText, roomText }) {
  const end = now * 1.08; const at = (value) => `${value / end * 100}%`;
  return <figure className="m-0 min-w-0">
    <figcaption className="label mb-3">{title}</figcaption>
    <div className="relative h-12 bg-[var(--track)]" aria-hidden="true">
      <span className="fill-exponent absolute inset-y-0 left-0" style={{ width: at(limit) }} />
      <span className="absolute inset-y-0 flex items-center justify-center bg-[var(--accent)] px-1 text-center text-[13px] font-medium leading-tight tabular-nums text-on-accent" style={{ left: at(limit), width: at(now - limit) }}>{roomText}</span>
      <span className="absolute -bottom-2 -top-2 w-[3px] -translate-x-1/2 bg-ink" style={{ left: at(now) }} />
    </div>
    <div className="relative mt-3 h-10 text-[13px] leading-[1.3] tabular-nums">
      <span className="absolute top-0 whitespace-nowrap text-right" style={{ right: `calc(100% - ${at(limit)} + 8px)` }}><span className="block text-[17px] font-medium tracking-[-0.012em] text-ink">{limitText}</span><span className="text-muted">liquidation starts</span></span>
      <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-center" style={{ left: at(now) }}><span className="block text-[17px] font-medium tracking-[-0.012em] text-ink">{nowText}</span><span className="text-muted">today</span></span>
    </div>
  </figure>;
}
