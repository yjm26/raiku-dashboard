import ExternalLink from './ExternalLink.jsx';
import SectionHeader from './SectionHeader.jsx';
import Tooltip from './Tooltip.jsx';
import { formatAddress, formatCompact, formatNumber } from '../data.js';

const whole = (v) => formatNumber(v, { maximumFractionDigits: 0 });
const pct = (v, digits = 1) => `${formatNumber(v, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
const fixed = (v, digits) => formatNumber(v, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const some = (value, format) => (value == null || !Number.isFinite(Number(value)) ? null : format(Number(value)));

function formatSpread(bps) {
  const sign = bps > 0.5 ? '+' : bps < -0.5 ? '−' : '';
  return `${sign}${fixed(Math.abs(bps), 0)} bps`;
}

function shortDateUtc(ms) {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
}

function daysLeft(ms) {
  if (!ms || !Number.isFinite(ms)) return null;
  const days = Math.ceil((ms - Date.now()) / 86_400_000);
  if (days <= 0) return 'matured';
  return days === 1 ? '1 day left' : `${days} days left`;
}

// One market: what it is on the left, its figures on the right.
function MarketRow({ id, title, description, note, link, items }) {
  return <article className="grid gap-x-12 gap-y-7 border-b border-rule py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-10" aria-labelledby={id}>
    <div className="min-w-0">
      <h3 id={id} className="h3">{title}</h3>
      <p className="m-0 mt-2 max-w-[420px] text-[15px] leading-[1.55] text-muted">{description}</p>
      {link ? <p className="m-0 mt-4 text-[15px] font-medium"><ExternalLink href={link.href} className="text-ink underline decoration-[var(--tick)] underline-offset-4 hover:decoration-[var(--ink)]">{link.label}</ExternalLink></p> : null}
    </div>
    <div className="min-w-0">
      <dl className={`m-0 grid grid-cols-2 gap-x-6 gap-y-7 ${items.length > 3 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {items.map(({ label, value, sub, hint }) => <div key={label} className="min-w-0">
          <dt className="label">{hint ? <Tooltip label={label} hint={hint} placement="bottom" /> : label}</dt>
          <dd className="m-0 mt-2 text-[24px] font-medium leading-tight tabular-nums tracking-[-0.02em] text-ink">{value ?? '—'}</dd>
          {sub ? <dd className="m-0 mt-1 text-[13px] leading-[1.45] tabular-nums text-muted">{sub}</dd> : null}
        </div>)}
      </dl>
      {note ? <p className="m-0 mt-7 border-t border-rule pt-4 text-[14px] leading-[1.55] text-muted">{note}</p> : null}
    </div>
  </article>;
}

function LendNote({ lend, vault }) {
  const top = lend?.wallets?.[0];
  if (!top || !lend.total) return null;
  const part = top.amount / lend.total * 100;
  if (part < 50) return null;
  const drop = vault.ltvPct && vault.liquidationThresholdPct ? 100 - vault.ltvPct / vault.liquidationThresholdPct * 100 : null;
  return <>
    One wallet, <ExternalLink href={`https://solscan.io/account/${top.owner}`} icon={false} className="font-mono text-[13px] text-ink underline-offset-4 hover:underline">{formatAddress(top.owner, 4, 4)}</ExternalLink>, deposited {pct(part)} of the collateral.
    {drop > 0 ? ` At the average loan, rkuSOL would have to fall about ${fixed(drop, 0)}% against ${vault.borrowSymbol} before liquidation starts.` : ''}
  </>;
}

export default function DefiOverviewCard({ snapshot }) {
  const defi = snapshot?.defi;
  if (!defi) return null;
  const vault = defi.jupiterLend;
  const markets = defi.exponentMarkets || [];
  const active = markets.filter((m) => m.status === 'active');
  const exponent = active.length ? active : markets.slice(0, 1);
  const market = defi.market && (defi.market.rkuSolUsd != null || defi.market.marketRateSol != null) ? defi.market : null;
  if (!vault && !exponent.length && !market) return null;

  return <section id="markets" className="section" aria-labelledby="markets-title">
    <SectionHeader id="markets-title" title="Markets for rkuSOL." aside="Lending, fixed yield and trading, read from each protocol's public data." />
    <div className="rule-top">
      {vault ? <MarketRow
        id="lend-title"
        title={`Jupiter Lend · ${vault.collateralSymbol}/${vault.borrowSymbol}`}
        description={`rkuSOL deposited as collateral to borrow ${vault.borrowSymbol}, while the stake keeps earning.`}
        link={vault.address ? { href: `https://solscan.io/account/${vault.address}`, label: `Vault #${vault.id}` } : null}
        note={snapshot.lend ? <LendNote lend={snapshot.lend} vault={vault} /> : null}
        items={[
          { label: 'Collateral', value: some(vault.collateralAmount, whole), sub: ['rkuSOL', some(vault.collateralUsd, (v) => `≈ $${formatCompact(v, 2)}`)].filter(Boolean).join(' · ') },
          { label: 'Borrowed', value: some(vault.borrowAmount, (v) => `$${formatCompact(v, 2)}`), sub: some(vault.borrowableAmount, (v) => `$${formatCompact(v, 2)} left to borrow`) },
          { label: 'Average loan', value: some(vault.ltvPct, (v) => pct(v)), sub: some(vault.liquidationThresholdPct, (v) => `of collateral, liquidated at ${whole(v)}%`), hint: `Total borrowed divided by the value of all collateral. A new loan can go up to ${some(vault.collateralFactorPct, whole) ?? '—'}%.` },
          { label: 'Borrow APR', value: some(vault.borrowAprPct, (v) => pct(v, 2)), sub: some(vault.totalPositions, (v) => `${whole(v)} positions`) },
        ]}
      /> : null}
      {exponent.map((exp) => <MarketRow
        key={exp.vaultAddress}
        id={`exponent-${exp.vaultAddress}`}
        title={`Exponent · ${shortDateUtc(exp.maturityMs)}`}
        description="PT-rkuSOL locks a fixed yield until that date. YT-rkuSOL takes the variable yield instead."
        items={[
          { label: 'Fixed APY', value: some(exp.impliedApyPct, (v) => pct(v, 2)), sub: some(exp.underlyingApyPct, (v) => `rkuSOL pays ${pct(v, 2)}`) },
          { label: 'PT price', value: some(exp.ptPrice, (v) => fixed(v, 4)), sub: some(exp.ytPrice, (v) => `YT ${fixed(v, 4)}`), hint: 'In rkuSOL value: PT and YT together are worth 1.' },
          { label: 'In the market', value: some(exp.totalMarketSize, whole), sub: ['rkuSOL', daysLeft(exp.maturityMs)].filter(Boolean).join(' · ') },
        ]}
      />)}
      {market ? <MarketRow
        id="dex-title"
        title="Trading on Jupiter"
        description="What rkuSOL sells for right now, next to what the stake pool says it is worth."
        items={[
          { label: 'Price', value: some(market.rkuSolUsd, (v) => `$${fixed(v, 2)}`), sub: some(market.marketRateSol, (v) => `${fixed(v, 4)} SOL`) },
          { label: 'Against the pool rate', value: some(market.pegSpreadBps, formatSpread), sub: some(market.poolRateSol, (v) => `pool rate ${fixed(v, 4)} SOL`), hint: `From a live Jupiter quote for selling ${some(market.quoteSize, whole) ?? 'a small amount of'} rkuSOL, compared with the stake pool's own rate. 100 bps is 1%.` },
          { label: '24h volume', value: some(market.volume24hUsd, (v) => `$${formatCompact(v, 2)}`), sub: some(market.traders24h, (v) => `${whole(v)} traders`) },
        ]}
      /> : null}
    </div>
  </section>;
}
