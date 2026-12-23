import Swatch from './Swatch.jsx';
import { formatNumber } from '../data.js';
import { GROUPS, slotCounts, totalOf } from '../supply.js';

// The supply as 100 block slots, 1% each, filling from the bottom with the largest group.
export default function SlotGrid({ groups }) {
  const total = totalOf(groups);
  const counts = slotCounts(groups);
  const shares = GROUPS.map((group) => ({ ...group, share: groups[group.key] / total * 100, count: counts[group.key] }))
    .sort((a, b) => b.share - a.share);
  const slots = shares.flatMap((group) => Array(group.count).fill(group)).reverse();
  const pct = (value) => `${formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

  return <figure className="m-0">
    <div className="crop p-2.5 sm:p-3">
      <div className="grid grid-cols-10 gap-[3px] sm:gap-1" role="img" aria-label={`Share of supply: ${shares.map((s) => `${s.name} ${pct(s.share)}`).join(', ')}`}>
        {slots.map((group, i) => <span key={i} title={`${group.name} ${pct(group.share)}`} className={`slot fill-${group.key} block h-[18px] sm:h-[27px]`} style={{ '--i': 99 - i }} />)}
      </div>
    </div>
    <figcaption className="mt-5">
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-[13px]">
        {shares.map((s) => <li key={s.key} className="flex items-center gap-2 text-ink"><Swatch group={s.key} />{s.name}<span className="tabular-nums text-muted">{pct(s.share)}</span></li>)}
      </ul>
      <p className="m-0 mt-3 text-[13px] text-muted">Each slot is 1% of the rkuSOL supply.</p>
    </figcaption>
  </figure>;
}
