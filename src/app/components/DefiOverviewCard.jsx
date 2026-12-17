import ExternalLink from './ExternalLink.jsx';
import SectionHeader from './SectionHeader.jsx';
import Tooltip from './Tooltip.jsx';
import { formatCompact, formatNumber } from '../data.js';

const whole = (v) => formatNumber(v, { maximumFractionDigits: 0 });
const pct = (v, digits = 1) => `${formatNumber(v, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

function formatSpread(bps) {
  if (bps == null || !Number.isFinite(bps)) return '—';
  const sign = bps > 0.05 ? '+' : bps < -0.05 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(bps), { minimumFractionDigits: 0, maximumFractionDigits: 0 })} bps`;
}

function shortDateUtc(ms) {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
}

function daysLeft(ms) {
  if (!ms || !Number.isFinite(ms)) return null;
  const diff = (ms - Date.now()) / 86_400_000;
  if (diff <= 0) return 'Matured';
  return `${Math.ceil(diff)}d left`;
}

function StatStrip({ items, cols = 'grid-cols-2 lg:grid-cols-4' }) {
  return (
    <dl className={`m-0 grid ${cols} gap-px border-t border-rule bg-rule`}>
      {items.map(({ label, value, sub, hint }) => (
        <div key={label} className="min-w-0 bg-surface px-4 py-4 sm:px-5">
          <dt className="label">{hint ? <Tooltip label={label} hint={hint} placement="bottom" /> : label}</dt>
          <dd className="m-0 mt-1.5 truncate text-[20px] font-medium tabular-nums tracking-[-0.014em] text-ink">{value}</dd>
          {sub ? <dd className="m-0 mt-0.5 truncate text-[12px] tabular-nums text-muted">{sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export default function DefiOverviewCard({ snapshot }) {
  const defi = snapshot?.defi;
  if (!defi) return null;

  const vault = defi.jupiterLend;
  const exp = (defi.exponentMarkets || []).find((m) => m.status === 'active') || (defi.exponentMarkets || [])[0] || null;
  const market = defi.market && (defi.market.rkuSolUsd != null || defi.market.marketRateSol != null) ? defi.market : null;

  if (!vault && !exp && !market) return null;

  const jupItems = vault ? [
    {
      label: 'Collateral',
      value: `${whole(vault.collateralAmount)} rkuSOL`,
      sub: vault.collateralUsd != null ? `≈ $${formatCompact(vault.collateralUsd, 2)}` : null,
    },
    {
      label: 'Borrowed',
      value: vault.borrowAmount != null ? `$${formatCompact(vault.borrowAmount, 2)} ${vault.borrowSymbol}` : '—',
      sub: vault.ltvPct != null ? `${pct(vault.ltvPct)} avg LTV` : null,
    },
    {
      label: 'Borrow APR',
      value: vault.borrowAprPct != null ? pct(vault.borrowAprPct, 2) : '—',
      sub: vault.totalPositions != null ? `${whole(vault.totalPositions)} positions` : null,
    },
    {
      label: 'Borrow limit',
      value: vault.borrowLimitUtilPct != null ? `${pct(vault.borrowLimitUtilPct)} used` : '—',
      sub: [
        vault.borrowableAmount != null ? `$${formatCompact(vault.borrowableAmount, 2)} left` : null,
        vault.collateralFactorPct != null && vault.liquidationThresholdPct != null ? `${whole(vault.collateralFactorPct)}% / ${whole(vault.liquidationThresholdPct)}% LTV` : null,
      ].filter(Boolean).join(' · ') || null,
    },
  ] : null;

  const expItems = exp ? [
    {
      label: 'Fixed APY',
      value: exp.impliedApyPct != null ? pct(exp.impliedApyPct, 2) : '—',
      sub: exp.underlyingApyPct != null ? `vs ${pct(exp.underlyingApyPct, 2)} base` : null,
    },
    {
      label: 'PT / YT price',
      value: exp.ptPrice != null && exp.ytPrice != null
        ? `${formatNumber(exp.ptPrice, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} / ${formatNumber(exp.ytPrice, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`
        : '—',
      sub: exp.yieldExposure != null ? `${formatNumber(exp.yieldExposure, { maximumFractionDigits: 0 })}× YT leverage` : null,
    },
    {
      label: 'Active supply',
      value: exp.totalMarketSize != null ? `${whole(exp.totalMarketSize)} rkuSOL` : '—',
      sub: daysLeft(exp.maturityMs),
    },
  ] : null;

  const dexItems = market ? [
    {
      label: 'Price',
      value: market.rkuSolUsd != null ? `$${formatNumber(market.rkuSolUsd)}` : '—',
      sub: market.priceChange24hPct != null
        ? `${market.priceChange24hPct >= 0 ? '+' : '−'}${formatNumber(Math.abs(market.priceChange24hPct), { maximumFractionDigits: 2 })}% 24h`
        : null,
    },
    {
      label: 'vs pool NAV',
      value: formatSpread(market.pegSpreadBps),
      sub: market.marketRateSol != null ? `${formatNumber(market.marketRateSol, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} SOL` : null,
      hint: 'Implied DEX rate (rkuSOL ÷ SOL) compared against the stake pool NAV rate.',
    },
    {
      label: '24h volume',
      value: market.volume24hUsd != null ? `$${formatCompact(market.volume24hUsd, 2)}` : '—',
      sub: market.traders24h != null ? `${whole(market.traders24h)} traders` : null,
    },
  ] : null;

  return (
    <section id="markets" className="mt-20 sm:mt-24" aria-labelledby="markets-title">
      <SectionHeader id="markets-title" title="Markets" />
      <div className="flex flex-col gap-4">
        {jupItems ? (
          <article className="panel min-w-0">
            <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5 sm:px-5">
              <h3 className="m-0 text-[16px] font-medium tracking-[-0.012em] text-ink">
                Jupiter Lend · {vault.collateralSymbol}/{vault.borrowSymbol}
              </h3>
              {vault.address ? (
                <ExternalLink href={`https://solscan.io/account/${vault.address}`} className="label underline-offset-4 hover:underline">
                  Vault #{vault.id}
                </ExternalLink>
              ) : null}
            </header>
            <StatStrip items={jupItems} />
          </article>
        ) : null}

        {(expItems || dexItems) ? (
          <div className={`grid gap-4 ${expItems && dexItems ? 'lg:grid-cols-2' : ''}`}>
            {expItems ? (
              <article className="panel min-w-0">
                <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5 sm:px-5">
                  <h3 className="m-0 text-[16px] font-medium tracking-[-0.012em] text-ink">
                    Exponent · {shortDateUtc(exp.maturityMs)}
                  </h3>
                  <span className="label">
                    {exp.ytMultiplier ? `${exp.ytMultiplier}× YT` : ''}{exp.ytMultiplier && exp.lpMultiplier ? ' · ' : ''}{exp.lpMultiplier ? `${exp.lpMultiplier}× LP` : ''}
                  </span>
                </header>
                <StatStrip items={expItems} cols="grid-cols-1 sm:grid-cols-3" />
              </article>
            ) : null}

            {dexItems ? (
              <article className="panel min-w-0">
                <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5 sm:px-5">
                  <h3 className="m-0 text-[16px] font-medium tracking-[-0.012em] text-ink">DEX</h3>
                  <span className="label">Jupiter</span>
                </header>
                <StatStrip items={dexItems} cols="grid-cols-1 sm:grid-cols-3" />
              </article>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
