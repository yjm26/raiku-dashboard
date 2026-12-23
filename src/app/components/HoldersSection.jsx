import DataSection from './DataSection.jsx';
import GrowthCharts from './GrowthCharts.jsx';
import HolderFlowsCard from './HolderFlowsCard.jsx';
import NewHoldersCard from './NewHoldersCard.jsx';
import SectionHeader from './SectionHeader.jsx';
import { formatNumber } from '../data.js';

const whole = (value) => formatNumber(value, { maximumFractionDigits: 0 });

export default function HoldersSection({ snapshot, pointsRows }) {
  const { ledger, stats } = snapshot;
  const aside = ledger
    ? `${whole(ledger.walletsEver)} wallets have held rkuSOL since launch. ${whole(stats.realWallets)} hold some today.`
    : `${whole(stats.realWallets)} personal wallets hold rkuSOL today.`;
  return <section id="holders" className="section" aria-labelledby="holders-title">
    <SectionHeader id="holders-title" title="Who holds it." aside={aside} />
    <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-14"><GrowthCharts snapshot={snapshot} /></div>
      {snapshot.flows ? <HolderFlowsCard flows={snapshot.flows} /> : <NewHoldersCard rows={snapshot.newHolders} />}
    </div>
    <DataSection rows={pointsRows} allRows={snapshot.allRows} former={ledger ? snapshot.formerHolders || [] : null} yt={snapshot.yt} />
  </section>;
}
