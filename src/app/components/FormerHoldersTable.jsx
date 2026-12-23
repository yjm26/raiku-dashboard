import { HolderName, SortableTh, WalletState } from './HoldersTable.jsx';
import { HEAD, OPTIONAL, ROW, TABLE, TD, TH } from './table-styles.js';
import { formatNumber } from '../data.js';

const date = (ms) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));

export default function FormerHoldersTable({ rows = [], startRank = 0, sortKey = null, sortDir = 'desc', onSort = () => {} }) {
  const sortProps = (key) => ({ sortKey: key, onSort, active: sortKey === key, dir: sortDir });
  return <div className="mt-5 overflow-x-auto"><table className={TABLE}><caption className="sr-only">Former rkuSOL holders</caption>
    <thead className={HEAD}><tr className="border-b border-rule">
      <th className={`${TH} w-10 sm:w-14`}>#</th>
      <th className={TH}>Wallet</th>
      <SortableTh label="Points earned" hint="1 point per rkuSOL per day while the wallet held it. It stopped growing once the wallet sold out." {...sortProps('points')} className="text-right" />
      <SortableTh label="Days held" hint="Total days the wallet held any rkuSOL." {...sortProps('daysHeld')} className={`text-right ${OPTIONAL}`} />
      <SortableTh label="Peak balance" hint="The most rkuSOL the wallet held at one time." {...sortProps('peak')} className={`text-right ${OPTIONAL}`} />
      <SortableTh label="Left on" hint="When the wallet's rkuSOL balance last went to zero (UTC)." {...sortProps('exitMs')} className="text-right" />
    </tr></thead>
    <tbody>{rows.length ? rows.map((r, i) => <tr className={ROW} key={r.owner}>
      <td className={`${TD} tabular-nums text-muted`}>{startRank + i + 1}</td>
      <td className={TD}><span className="flex flex-wrap items-center gap-x-3 gap-y-1"><HolderName row={r} />{r.lent ? <WalletState row={r} /> : null}</span></td>
      <td className={`${TD} text-right tabular-nums`}>{formatNumber(r.points, { maximumFractionDigits: 0 })}</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums`}>{formatNumber(r.daysHeld, { maximumFractionDigits: 1 })}</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums`}>{formatNumber(r.peak)}</td>
      <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{date(r.exitMs)}</td>
    </tr>) : <tr><td colSpan={6} className="px-4 py-6 text-center text-[14px] text-muted">No former holders match.</td></tr>}</tbody>
  </table></div>;
}
