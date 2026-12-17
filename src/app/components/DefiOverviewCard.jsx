import ExternalLink from './ExternalLink.jsx';
import SectionHeader from './SectionHeader.jsx';
import Tooltip from './Tooltip.jsx';
import { formatCompact, formatNumber } from '../data.js';

const whole = (v) => formatNumber(v, { maximumFractionDigits: 0 });
const pct = (v, digits = 1) => `${formatNumber(v, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

function protocolColor(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('jupiter')) return 'var(--seg-jupiter)';
  if (n.includes('exponent')) return 'var(--seg-exponent)';
  if (n.includes('kamino')) return 'var(--seg-kamino)';
  if (n.includes('personal')) return 'var(--seg-wallet)';
  return 'var(--seg-other)';
}

function formatSpread(bps) {
  if (bps == null || !Number.isFinite(bps)) return '—';
  const sign = bps > 0.05 ? '+' : bps < -0.05 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(bps), { minimumFractionDigits: 0, maximumFractionDigits: 0 })} bps`;
}

function daysUntil(ms) {
  if (!ms || !Number.isFinite(ms)) return null;
  const diff = (ms - Date.now()) / 86_400_000;
  if (diff <= 0) return 'Matured';
  if (diff < 1) return `${Math.max(1, Math.round(diff * 24))}h left`;
  return `${Math.ceil(diff)}d left`;
}

function shortDateUtc(ms) {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
}

function ProtocolBreakdown({ defi, realWallets }) {
  const protocols = (defi.protocols || []).filter((p) => p.amount >= 1);
  const rows = [
    ...protocols.map((p) => ({
      key: p.name,
      name: p.name,
      amount: p.amount,
      sharePct: p.sharePct,
      sub: `${p.accounts} ${p.accounts === 1 ? 'account' : 'accounts'}`,
      href: p.topAddress ? `https://solscan.io/account/${p.topAddress}` : null,
    })),
    ...(defi.walletSupply > 0 ? [{
      key: 'personal-wallets',
      name: 'Personal wallets',
      amount: defi.walletSupply,
      sharePct: defi.walletShare,
      sub: realWallets ? `${whole(realWallets)} wallets` : 'excl. programs',
      href: null,
    }] : []),
  ].sort((a, b) => b.amount - a.amount);

  if (!rows.length) return null;

  return (
    <div>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="m-0 text-[19px] font-medium leading-tight tracking-[-0.012em] text-ink">Where rkuSOL lives</h3>
        <p className="m-0 text-[13px] text-muted">
          <span className="font-medium text-ink">{pct(defi.defiShare)}</span> in DeFi &amp; programs
        </p>
      </header>
      <div className="mt-4 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="sr-only">rkuSOL supply grouped by DeFi protocol and personal wallets</caption>
        <thead className="label text-left text-muted">
          <tr>
            <th scope="col" className="py-2 pr-3 font-normal">Venue</th>
            <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">Scope</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">rkuSOL</th>
            <th scope="col" className="w-[30%] py-2 font-normal">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-rule">
              <th scope="row" className="whitespace-nowrap py-2.5 pr-3 text-left font-normal text-ink">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0" style={{ background: protocolColor(row.name) }} aria-hidden="true" />
                  {row.href
                    ? <ExternalLink href={row.href} icon={false} className="text-ink underline-offset-4 hover:underline">{row.name}</ExternalLink>
                    : <span>{row.name}</span>}
                </span>
              </th>
              <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted sm:table-cell">{row.sub}</td>
              <td className="whitespace-nowrap py-2.5 pr-4 text-right tabular-nums text-ink">{formatNumber(row.amount, { maximumFractionDigits: 0 })}</td>
              <td className="py-2.5">
                <span className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-ink">{row.sharePct > 0 && row.sharePct < 0.1 ? '<0.1%' : pct(row.sharePct)}</span>
                </span>
                <span className="mt-1.5 block h-1 bg-rule">
                  <span className="block h-full" style={{ width: `${Math.min(100, row.sharePct)}%`, minWidth: row.sharePct > 0 ? 2 : 0, background: protocolColor(row.name) }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function MarketPegStrip({ market }) {
  if (!market || (market.rkuSolUsd == null && market.marketRateSol == null)) return null;
  const cells = [
    {
      label: 'DEX price',
      value: market.rkuSolUsd != null ? `$${formatNumber(market.rkuSolUsd)}` : '—',
      sub: market.priceChange24hPct != null
        ? `${market.priceChange24hPct >= 0 ? '+' : '−'}${formatNumber(Math.abs(market.priceChange24hPct), { maximumFractionDigits: 2 })}% 24h`
        : null,
      hint: 'Live Jupiter market price for rkuSOL in USD.',
    },
    {
      label: 'Market vs pool NAV',
      value: market.marketRateSol != null ? `${formatNumber(market.marketRateSol, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} SOL` : '—',
      sub: market.pegSpreadBps != null ? `${formatSpread(market.pegSpreadBps)} vs pool` : null,
      hint: 'Implied DEX exchange rate (rkuSOL ÷ SOL price) compared against the stake pool NAV rate. Small discounts near −10 bps reflect the 0.1% pool withdrawal fee.',
    },
    {
      label: '24h DEX volume',
      value: market.volume24hUsd != null ? `$${formatCompact(market.volume24hUsd, 2)}` : '—',
      sub: market.traders24h != null ? `${whole(market.traders24h)} traders` : null,
      hint: '24-hour buy + sell volume reported by Jupiter token analytics.',
    },
  ];

  return (
    <div className="mt-6 border-t border-rule pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="m-0 text-[15px] font-medium text-ink">DEX market &amp; peg</h4>
        <span className="label">Jupiter price feed</span>
      </div>
      <dl className="m-0 mt-3 grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
        {cells.map((c) => (
          <div key={c.label} className="min-w-0 bg-surface px-3.5 py-3">
            <dt className="label"><Tooltip label={c.label} hint={c.hint} placement="bottom" /></dt>
            <dd className="m-0 mt-1.5 truncate text-[16px] font-medium tabular-nums text-ink">{c.value}</dd>
            {c.sub ? <dd className="m-0 mt-0.5 truncate text-[12px] tabular-nums text-muted">{c.sub}</dd> : null}
          </div>
        ))}
      </dl>
    </div>
  );
}

function JupiterLendCard({ vault }) {
  if (!vault) return null;
  const util = vault.borrowLimitUtilPct ?? 0;
  const facts = [
    ['Collateral', `${whole(vault.collateralAmount)} rkuSOL`, vault.collateralUsd != null ? `≈ $${formatCompact(vault.collateralUsd, 2)}` : null],
    ['USDC borrowed', vault.borrowAmount != null ? `$${formatCompact(vault.borrowAmount, 2)}` : '—', vault.ltvPct != null ? `${pct(vault.ltvPct)} avg LTV` : null],
    ['Borrow APR', vault.borrowAprPct != null ? pct(vault.borrowAprPct, 2) : '—', vault.totalPositions != null ? `${whole(vault.totalPositions)} positions` : null],
    ['Max LTV / Liq.', vault.collateralFactorPct != null && vault.liquidationThresholdPct != null ? `${whole(vault.collateralFactorPct)}% / ${whole(vault.liquidationThresholdPct)}%` : '—', vault.liquidationPenaltyPct != null ? `${whole(vault.liquidationPenaltyPct)}% liq. penalty` : null],
  ];
  return (
    <article className="panel p-4 sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-[17px] font-medium leading-tight tracking-[-0.012em] text-ink">
          Jupiter Lend · {vault.collateralSymbol}/{vault.borrowSymbol}
        </h3>
        {vault.address ? (
          <ExternalLink href={`https://solscan.io/account/${vault.address}`} className="label underline-offset-4 hover:underline">
            Vault #{vault.id}
          </ExternalLink>
        ) : null}
      </header>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-px border border-rule bg-rule">
        {facts.map(([label, value, sub]) => (
          <div key={label} className="min-w-0 bg-surface px-3.5 py-3">
            <dt className="label">{label}</dt>
            <dd className="m-0 mt-1 truncate text-[16px] font-medium tabular-nums text-ink">{value}</dd>
            {sub ? <dd className="m-0 mt-0.5 truncate text-[12px] tabular-nums text-muted">{sub}</dd> : null}
          </div>
        ))}
      </dl>
      {vault.borrowLimitAmount ? (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2 text-[12px]">
            <span className="label">Borrow limit used</span>
            <span className="tabular-nums text-muted">
              {pct(util)} · ${formatCompact(vault.borrowableAmount, 2)} borrowable
            </span>
          </div>
          <div className="mt-1.5 h-1.5 bg-rule">
            <div className="h-full bg-[var(--seg-jupiter)]" style={{ width: `${Math.min(100, Math.max(0, util))}%` }} />
          </div>
        </div>
      ) : null}
    </article>
  );
}

function ExponentMarketCard({ markets }) {
  const active = (markets || []).find((m) => m.status === 'active') || (markets || [])[0];
  if (!active) return null;
  const remaining = daysUntil(active.maturityMs);
  const facts = [
    ['Fixed / Implied APY', active.impliedApyPct != null ? pct(active.impliedApyPct, 2) : '—', active.underlyingApyPct != null ? `vs ${pct(active.underlyingApyPct, 2)} base` : null],
    ['PT / YT price', active.ptPrice != null && active.ytPrice != null ? `${formatNumber(active.ptPrice, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} / ${formatNumber(active.ytPrice, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}` : '—', active.yieldExposure != null ? `${formatNumber(active.yieldExposure, { maximumFractionDigits: 0 })}× YT leverage` : null],
    ['Active PT/YT supply', active.totalMarketSize != null ? `${whole(active.totalMarketSize)} rkuSOL` : '—', active.liquidityRkuSol != null ? `${whole(active.liquidityRkuSol)} pool liq.` : null],
    ['Maturity', shortDateUtc(active.maturityMs), remaining],
  ];
  return (
    <article className="panel p-4 sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-[17px] font-medium leading-tight tracking-[-0.012em] text-ink">
          Exponent · Active market
        </h3>
        <span className="label">
          {active.ytMultiplier ? `${active.ytMultiplier}× YT` : ''}{active.ytMultiplier && active.lpMultiplier ? ' · ' : ''}{active.lpMultiplier ? `${active.lpMultiplier}× LP` : ''}
        </span>
      </header>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-px border border-rule bg-rule">
        {facts.map(([label, value, sub]) => (
          <div key={label} className="min-w-0 bg-surface px-3.5 py-3">
            <dt className="label">{label}</dt>
            <dd className="m-0 mt-1 truncate text-[16px] font-medium tabular-nums text-ink">{value}</dd>
            {sub ? <dd className="m-0 mt-0.5 truncate text-[12px] tabular-nums text-muted">{sub}</dd> : null}
          </div>
        ))}
      </dl>
    </article>
  );
}

export default function DefiOverviewCard({ snapshot }) {
  const defi = snapshot?.defi;
  if (!defi) return null;
  const hasProtocols = Array.isArray(defi.protocols) && defi.protocols.length > 0;
  const hasRight = Boolean(defi.jupiterLend || (defi.exponentMarkets && defi.exponentMarkets.length > 0));
  if (!hasProtocols && !hasRight && !defi.market) return null;

  return (
    <section id="defi" className="mt-20 sm:mt-24" aria-labelledby="defi-title">
      <SectionHeader
        id="defi-title"
        title="DeFi & market"
        aside="On-chain protocol holdings, Jupiter Lend vault, Exponent market and DEX peg"
      />
      <div className={`grid gap-4 ${hasRight ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]' : ''}`}>
        <div className="panel flex min-w-0 flex-col p-4 sm:p-5">
          <ProtocolBreakdown defi={defi} realWallets={snapshot?.stats?.realWallets} />
          <MarketPegStrip market={defi.market} />
        </div>
        {hasRight ? (
          <div className="flex min-w-0 flex-col gap-4">
            <JupiterLendCard vault={defi.jupiterLend} />
            <ExponentMarketCard markets={defi.exponentMarkets} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
