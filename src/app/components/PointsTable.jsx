import Tooltip from './Tooltip.jsx';
import { HolderName, WalletState } from './HoldersTable.jsx';
import { HEAD, OPTIONAL, ROW, TABLE, TD, TH } from './table-styles.js';
import { formatNumber } from '../data.js';

export default function PointsTable({ rows = [], startRank = 0, exact = false }) {
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  const hint = (label, text) => <Tooltip label={label} hint={text} placement="bottom" align="end" />;
  return <div className="mt-5 overflow-x-auto"><table className={TABLE}><caption className="sr-only">Estimated points leaderboard</caption>
    <thead className={HEAD}><tr className="border-b border-rule">
      <th className={`${TH} w-10 sm:w-14`}>#</th>
      <th className={TH}>Wallet</th>
      <th className={`${TH} text-right`}>Balance</th>
      <th className={`${TH} ${OPTIONAL} text-right`}>{hint('Days held', "Days the wallet has held rkuSOL, from its on-chain history. Gaps when it held none don't count.")}</th>
      <th className={`${TH} text-right`}>{hint('Estimated points', exact ? "1 point per rkuSOL per day, counted from the wallet's actual balance each day. An estimate, not an official Raiku figure." : 'Balance × days held. An analytical estimate, not an official Raiku figure.')}</th>
      <th className={`${TH} ${OPTIONAL} text-right`}>{hint('Daily', 'Points this wallet earns per day at its current balance (1 rkuSOL = 1 point/day).')}</th>
    </tr></thead>
    <tbody>{sorted.map((r, i) => <tr className={ROW} key={r.owner}>
      <td className={`${TD} tabular-nums text-muted`}>{startRank + i + 1}</td>
      <td className={TD}>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><HolderName row={r} /><WalletState row={r} /></span>
      </td>
      <td className={`${TD} text-right tabular-nums`}>{formatNumber(r.amount)}</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums`}>{formatNumber(r.daysHeld, { maximumFractionDigits: 1 })}</td>
      <td className={`${TD} text-right tabular-nums`}>{formatNumber(r.score, { maximumFractionDigits: 0 })}</td>
      <td className={`${TD} ${OPTIONAL} text-right tabular-nums text-muted`}>{r.exitMs ? '—' : `+${formatNumber(r.amount)}`}</td>
    </tr>)}</tbody>
  </table></div>;
}
