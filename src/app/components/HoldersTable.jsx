import ExternalLink from './ExternalLink.jsx';
import Swatch from './Swatch.jsx';
import Tooltip from './Tooltip.jsx';
import { HEAD, OPTIONAL, ROW, TABLE, TD, TH } from './table-styles.js';
import { formatAddress, formatCompact, formatNumber } from '../data.js';
import { groupOf } from '../supply.js';

const SortArrow = ({ active, dir }) => (
  <span className={`ml-1 inline-block w-2.5 ${active ? 'text-ink' : 'text-faint'}`} aria-hidden="true">{active ? (dir === 'desc' ? '↓' : '↑') : '↕'}</span>
);

export function SortableTh({ label, sortKey, onSort, active, dir, hint, className = '' }) {
  return (
    <th className={`${TH} ${className}`} aria-sort={active ? (dir === 'desc' ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => onSort(sortKey)} className="inline-flex items-center transition-colors hover:text-ink">
        {hint ? <Tooltip label={label} hint={hint} placement="bottom" align="end" focusable={false} /> : label}<SortArrow active={active} dir={dir} />
      </button>
    </th>
  );
}

// What became of a wallet whose balance is lower than what it owns, or that holds nothing now.
export function WalletState({ row }) {
  if (row.lent) return <span className="tag" title={`${formatNumber(row.lent)} rkuSOL deposited in Jupiter Lend`}>{formatCompact(row.lent)} in Lend</span>;
  return row.exitMs ? <span className="tag" title="Sold out; keeps the points it earned">left</span> : null;
}

export function HolderName({ row }) {
  if (!row.isPda) return <ExternalLink href={`https://solscan.io/account/${row.owner}`} icon={false} className="whitespace-nowrap font-mono text-[13px] text-ink underline-offset-4 hover:underline">{formatAddress(row.owner)}</ExternalLink>;
  return <span className="inline-flex items-center gap-3 sm:whitespace-nowrap">
    <Swatch group={groupOf(row)} />
    <ExternalLink href={`https://solscan.io/account/${row.owner}`} icon={false} className="text-ink underline-offset-4 hover:underline">{row.pdaLabel || 'Pool or program'}</ExternalLink>
  </span>;
}

export default function HoldersTable({ rows = [], startRank = 0, sortKey = null, sortDir = 'desc', onSort = () => {} }) {
  const sortProps = (key) => ({ sortKey: key, onSort, active: sortKey === key, dir: sortDir });
  return <div className="mt-5 overflow-x-auto"><table className={TABLE}><caption className="sr-only">All rkuSOL holders</caption>
    <thead className={HEAD}><tr className="border-b border-rule">
      <th className={`${TH} w-10 sm:w-14`}>#</th>
      <th className={TH}>Wallet</th>
      <SortableTh label="rkuSOL" {...sortProps('amount')} className="text-right" />
      <SortableTh label="Share" {...sortProps('sharePct')} className={`text-right ${OPTIONAL}`} />
      <SortableTh label="Days held" hint="Days the wallet has held rkuSOL, from its on-chain history. Gaps when it held none don't count." {...sortProps('daysHeld')} className={`text-right ${OPTIONAL}`} />
      <SortableTh label="Points" hint="1 point per rkuSOL per day, from each wallet's actual daily balance. Pool and program accounts aren't counted. An estimate, not an official Raiku figure." {...sortProps('score')} className="text-right" />
    </tr></thead>
    <tbody>{rows.map((r, i) => <tr className={ROW} key={r.owner}>
      <td className={`${TD} tabular-nums text-muted`}>{startRank + i + 1}</td>
      <td className={TD}><span className="flex flex-wrap items-center gap-x-3 gap-y-1"><HolderName row={r} /><WalletState row={r} /></span></td>
      <td className={`${TD} text-right tabular-nums`}>{formatNumber(r.amount)}</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums`}>{formatNumber(r.sharePct, { maximumFractionDigits: 2 })}%</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums`}>{r.isPda ? <span className="text-faint">—</span> : formatNumber(r.daysHeld, { maximumFractionDigits: 1 })}</td>
      <td className={`${TD} text-right tabular-nums`}>{r.isPda ? <span className="text-faint" title="Pool and program accounts aren't counted for points">—</span> : formatNumber(r.score, { maximumFractionDigits: 0 })}</td>
    </tr>)}</tbody>
  </table></div>;
}
