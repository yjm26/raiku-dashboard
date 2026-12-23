import ExternalLink from './ExternalLink.jsx';
import SectionHeader from './SectionHeader.jsx';
import SupplyHistory from './SupplyHistory.jsx';
import Swatch from './Swatch.jsx';
import Tooltip from './Tooltip.jsx';
import { shortDate } from './TrendChart.jsx';
import { formatAddress, formatNumber } from '../data.js';
import { GROUPS, groupOf, supplyNow, supplySeries, totalOf } from '../supply.js';

const pct = (value) => `${formatNumber(value, { maximumFractionDigits: 1 })}%`;
const share = (value) => (value > 0 && value < 0.1 ? '<0.1%' : pct(value));
const whole = (value) => formatNumber(value, { maximumFractionDigits: 0 });
const sizeLabel = ({ min, max }) => (max == null ? `${whole(min)}+` : min === 0 ? `Under ${whole(max)}` : `${whole(min)}–${whole(max)}`);

// "Jupiter Lend holds 85% of supply, up from 0% on Aug 19."
export function supplySentence(snapshot) {
  const now = supplyNow(snapshot);
  if (!now) return null;
  const top = GROUPS.reduce((a, b) => (now[b.key] > now[a.key] ? b : a));
  const part = now[top.key] / totalOf(now) * 100;
  const first = supplySeries(snapshot.protocolHistory)[0];
  const before = first ? first[top.key] / totalOf(first) * 100 : null;
  const round = (value) => `${formatNumber(value, { maximumFractionDigits: 0 })}%`;
  const verb = top.key === 'wallets' || top.key === 'other' ? 'hold' : 'holds';
  const change = before == null || round(before) === round(part) ? '' : `, ${part > before ? 'up' : 'down'} from ${round(before)} on ${shortDate(first.label)}`;
  return `${top.name} ${verb} ${round(part)} of supply${change}.`;
}

function LargestAccounts({ snapshot }) {
  const rows = (snapshot.topHolders || []).slice(0, 8);
  if (!rows.length) return null;
  return <section aria-labelledby="largest-title" className="min-w-0">
    <header className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 id="largest-title" className="h3">Largest accounts</h3>
      <p className="m-0 text-[14px] text-muted">Top 10 hold <span className="font-medium text-ink">{pct(Number(snapshot.stats?.top10Share || 0))}</span></p>
    </header>
    <table className="rule-top w-full border-collapse text-[14px]">
      <caption className="sr-only">Largest holders by share of supply</caption>
      <thead className="sr-only"><tr><th scope="col">Holder</th><th scope="col">rkuSOL</th><th scope="col">Share</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.owner} className="border-b border-rule">
        <td className="w-full max-w-0 py-3 pr-3"><span className="flex min-w-0 items-center gap-3">
          <Swatch group={groupOf(row)} />
          <ExternalLink href={`https://solscan.io/account/${row.owner}`} icon={false} className={`truncate text-ink underline-offset-4 hover:underline ${row.isPda ? '' : 'font-mono text-[13px]'}`}>{row.isPda ? row.pdaLabel || 'Pool or program' : formatAddress(row.owner)}</ExternalLink>
        </span></td>
        <td className="whitespace-nowrap py-3 pr-4 text-right tabular-nums text-ink">{whole(row.amount)}</td>
        <td className="w-14 whitespace-nowrap py-3 text-right tabular-nums text-muted">{pct(row.sharePct)}</td>
      </tr>)}</tbody>
    </table>
  </section>;
}

function Share({ value, part }) {
  return <>
    <span className="flex items-baseline justify-between gap-2 tabular-nums"><span className="text-ink">{value}</span><span className="text-[13px] text-muted">{share(part)}</span></span>
    <span className="mt-1.5 block h-1 bg-rule"><span className="block h-full bg-[var(--chart-line)]" style={{ width: `${part}%`, minWidth: part > 0 ? 2 : 0 }} /></span>
  </>;
}

// Personal wallets grouped by balance: how many there are and how much of the wallet-held rkuSOL they hold.
export function WalletSizes({ sizes }) {
  const wallets = sizes.reduce((total, size) => total + size.wallets, 0);
  const amount = sizes.reduce((total, size) => total + size.amount, 0);
  if (!wallets) return null;
  return <section aria-labelledby="sizes-title" className="min-w-0">
    <header className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 id="sizes-title" className="h3">Wallet sizes</h3>
      <p className="m-0 text-[14px] text-muted">{whole(wallets)} personal wallets by balance</p>
    </header>
    <table className="rule-top w-full border-collapse text-[14px]">
      <caption className="sr-only">Personal wallets by rkuSOL balance</caption>
      <thead className="label text-left"><tr className="border-b border-rule">
        <th scope="col" className="py-2.5 pr-4 font-normal"><Tooltip label="Balance" hint="rkuSOL in the wallet. Each range includes its lower number, not the upper one." placement="bottom" /></th>
        <th scope="col" className="py-2.5 pr-5 font-normal">Wallets</th>
        <th scope="col" className="py-2.5 font-normal"><Tooltip label="rkuSOL" hint="rkuSOL held by the wallets in each range, and their share of all rkuSOL in personal wallets." placement="bottom" align="end" /></th>
      </tr></thead>
      <tbody>{sizes.map((size) => <tr key={size.min} className="border-b border-rule">
        <th scope="row" className="whitespace-nowrap py-3 pr-4 text-left font-normal text-ink">{sizeLabel(size)}</th>
        <td className="w-[36%] py-3 pr-5"><Share value={whole(size.wallets)} part={size.wallets / wallets * 100} /></td>
        <td className="w-[36%] py-3"><Share value={whole(size.amount)} part={amount ? size.amount / amount * 100 : 0} /></td>
      </tr>)}</tbody>
    </table>
  </section>;
}

export default function SupplySection({ snapshot }) {
  return <section id="supply" className="section" aria-labelledby="supply-title">
    <SectionHeader id="supply-title" title="Where the supply sits." aside={supplySentence(snapshot)} />
    <SupplyHistory history={snapshot.protocolHistory} />
    <div className="mt-14 grid gap-x-12 gap-y-14 lg:mt-20 lg:grid-cols-2">
      <LargestAccounts snapshot={snapshot} />
      {snapshot.holderSizes ? <WalletSizes sizes={snapshot.holderSizes} /> : null}
    </div>
  </section>;
}
