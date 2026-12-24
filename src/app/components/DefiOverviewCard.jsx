import Bars, { PriceRoom, Split } from './Bars.jsx';
import ExternalLink from './ExternalLink.jsx';
import SectionHeader from './SectionHeader.jsx';
import Tooltip from './Tooltip.jsx';
import UseComparison from './UseComparison.jsx';
import { shortDate } from './TrendChart.jsx';
import { formatAddress, formatCompact, formatNumber } from '../data.js';
import { compareUses, earlier, expectedApy, liquidation, nextMarket, pointsPrice, protocolChange, sellOrUnstake, ytBreakEven, ytPriceParts } from '../strategies.js';

const whole = (v) => formatNumber(v, { maximumFractionDigits: 0 });
const fixed = (v, digits) => formatNumber(v, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (v, digits = 1) => `${fixed(v, digits)}%`;
const money = (v) => `$${formatCompact(v, 2)}`;
const some = (value, format) => (value == null || !Number.isFinite(Number(value)) ? null : format(Number(value)));
const sign = (v, digits) => (Number(Math.abs(v).toFixed(digits)) === 0 ? '' : v > 0 ? '+' : '−');
const signed = (v, digits) => `${sign(v, digits)}${fixed(Math.abs(v), digits)}`;
const line = (...parts) => parts.filter(Boolean).join(' · ');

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

// One market: its conclusion on the left, the picture behind it on the right, and every figure on request.
function MarketRow({ id, title, reading, link, visuals, raw, note }) {
  const facts = raw.filter(([, value]) => value); const shown = visuals.filter(Boolean);
  return <article className="grid gap-x-12 gap-y-7 border-b border-rule py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:py-11" aria-labelledby={id}>
    <div className="min-w-0">
      <h3 id={id} className="label m-0">{title}</h3>
      {reading ? <p className="m-0 mt-3 max-w-[420px] text-pretty text-[22px] font-medium leading-[1.25] tracking-[-0.018em] text-ink lg:text-[24px]">{reading}</p> : null}
    </div>
    <div className="min-w-0">
      {shown.length ? <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2">{shown.map((visual, i) => <div key={i} className="min-w-0">{visual}</div>)}</div> : null}
      {facts.length ? <details className={shown.length ? 'mt-7' : ''} open={!shown.length}>
        <summary className="label w-fit cursor-pointer underline decoration-[var(--tick)] decoration-dotted underline-offset-[5px]">All figures</summary>
        <dl className="m-0 mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-[13px] leading-[1.5]">
          {facts.map(([label, value]) => <div key={label} className="flex gap-x-1.5"><dt className="text-muted">{label}</dt><dd className="m-0 tabular-nums text-ink">{value}</dd></div>)}
        </dl>
        {note ? <p className="m-0 mt-3 text-[13px] leading-[1.5] text-muted">{note}</p> : null}
        {link ? <p className="m-0 mt-3 text-[13px]"><ExternalLink href={link.href} className="text-ink underline decoration-[var(--tick)] underline-offset-4 hover:decoration-[var(--ink)]">{link.label}</ExternalLink></p> : null}
      </details> : null}
    </div>
  </article>;
}

function LendNote({ lend }) {
  const top = lend?.wallets?.[0];
  if (!top || !lend.total) return null;
  const part = top.amount / lend.total * 100;
  if (part < 50) return null;
  return <>One wallet, <ExternalLink href={`https://solscan.io/account/${top.owner}`} icon={false} className="font-mono text-[12px] text-ink underline-offset-4 hover:underline">{formatAddress(top.owner, 4, 4)}</ExternalLink>, deposited {pct(part)} of the collateral, so the average loan is close to its own.</>;
}

// In every pair the solid bar is the better one to have.
const better = (yes) => (yes ? 'fill-lend' : 'fill-other');
const was = (past) => (past ? `${pct(past.value, 2)} on ${shortDate(past.date)}` : null);
const heading = (label, hint) => <Tooltip label={label} hint={hint} placement="bottom" />;

function LendRow({ snapshot, vault }) {
  const apy = expectedApy(snapshot); const apr = some(vault.borrowAprPct, Number); const gap = apy != null && apr != null ? apy - apr : null;
  const solUsd = snapshot.defi.market?.solUsd ?? snapshot.stats?.solPriceUsd; const limit = liquidation(vault, solUsd);
  const change = protocolChange(snapshot.protocolHistory, 'Jupiter Lend');
  return <MarketRow
    id="lend-title"
    title={`Jupiter Lend · ${vault.collateralSymbol}/${vault.borrowSymbol}`}
    reading={gap == null ? null : `A ${vault.borrowSymbol} loan costs ${Math.abs(gap) <= 0.5 ? 'about what' : gap > 0 ? 'less than' : 'more than'} the stake earns.`}
    visuals={[
      gap != null ? <Bars title="A year" hint={heading('Earned and paid, a year', 'What rkuSOL paid over the last 30 days, next to the yearly cost of a loan. When they are close, borrowing to stake more adds almost nothing.')} rows={[
        { label: 'Stake earns', value: apy, text: pct(apy, 2), fill: 'fill-lend' },
        { label: 'Loan costs', value: apr, text: pct(apr, 2) },
      ]} /> : null,
      limit ? <PriceRoom title={heading('SOL price, for the average loan', `The average loan is ${pct(vault.ltvPct)} of its collateral, and loans are liquidated at ${whole(vault.liquidationThresholdPct)}%.`)} limit={limit.solUsd} now={Number(solUsd)} limitText={`$${fixed(limit.solUsd, 2)}`} nowText={`$${fixed(solUsd, 2)}`} roomText={`−${fixed(limit.dropPct, 0)}%`} /> : null,
    ]}
    link={vault.address ? { href: `https://solscan.io/account/${vault.address}`, label: `Vault #${vault.id}` } : null}
    raw={[
      ['Collateral', some(vault.collateralAmount, (v) => `${whole(v)} rkuSOL${vault.collateralUsd ? ` (${money(vault.collateralUsd)})` : ''}`)],
      [change ? `Change in ${change.days} days` : '', some(change?.change, (v) => `${signed(v, 0)} rkuSOL`)],
      ['Borrowed', some(vault.borrowAmount, money)],
      ['Left to borrow', some(vault.borrowableAmount, money)],
      ['Average loan', some(vault.ltvPct, (v) => pct(v))],
      ['Positions', some(vault.totalPositions, whole)],
      ['Loan cost was', was(earlier(snapshot.marketHistory, 'borrowAprPct'))],
    ]}
    note={snapshot.lend ? <LendNote lend={snapshot.lend} /> : null}
  />;
}

function ExponentRow({ snapshot, exp, next }) {
  const apy = expectedApy(snapshot); const rate = some(exp.impliedApyPct, Number); const gap = apy != null && rate != null ? rate - apy : null;
  const parts = next ? ytPriceParts(snapshot) : null; const change = protocolChange(snapshot.protocolHistory, 'Exponent');
  const past = earlier((snapshot.marketHistory || []).filter((row) => row.maturityMs === exp.maturityMs), 'fixedApyPct');
  const price = next ? pointsPrice(snapshot) : null;
  return <MarketRow
    id={`exponent-${exp.vaultAddress}`}
    title={`Exponent · ${shortDateUtc(exp.maturityMs)}`}
    reading={gap == null ? null : Math.abs(gap) < 0.05 ? 'Locking the yield pays the same as holding.' : `Locking the yield pays ${gap > 0 ? 'more' : 'less'} than holding.`}
    visuals={[
      gap != null ? <Bars title="Yield, a year" hint={heading('Yield, a year', 'PT locks in the fixed yield until it matures, before a small trading fee. The other bar is what rkuSOL paid over the last 30 days.')} rows={[
        { label: 'Locked with PT', value: rate, text: pct(rate, 2), fill: better(rate >= apy) },
        { label: 'Holding', value: apy, text: pct(apy, 2), fill: better(apy > rate) },
      ]} /> : null,
      parts ? <Split title={heading('What the price of 1 YT pays for', `YT collects the yield until it matures, less Exponent's 5.5% cut. The rest of its price is a bet on ${snapshot.yt?.pointsPerYtDay ?? exp.ytMultiplier} points per YT per day, the boost Exponent lists. Raiku's official count had no YT points when checked.`)} total={parts.price} parts={[
        { label: 'yield it should collect', value: parts.yield, text: pct(parts.yield / parts.price * 100, 0), fill: 'fill-lend' },
        ...(parts.points > 0 ? [{ label: price > 0 ? `points, $${fixed(price, 2)} per 1,000` : 'points', value: parts.points, text: pct(parts.points / parts.price * 100, 0), fill: 'fill-exponent' }] : []),
      ]} /> : null,
    ]}
    raw={[
      ['PT', some(exp.ptPrice, (v) => `${fixed(v, 4)} SOL`)],
      ['YT', some(exp.ytPrice, (v) => `${fixed(v, 4)} SOL`)],
      ['YT breaks even at', next ? some(ytBreakEven(snapshot), (v) => `${pct(v, 2)} APY`) : null],
      ['In the market', some(exp.totalMarketSize, (v) => `${whole(v)} rkuSOL`)],
      ['Liquidity', some(exp.liquidityRkuSol, (v) => `${whole(v)} rkuSOL`)],
      [change ? `Exponent in ${change.days} days` : '', some(change?.change, (v) => `${signed(v, 0)} rkuSOL`)],
      ['Fixed yield was', was(past)],
      ['Matures', daysLeft(exp.maturityMs)],
    ]}
  />;
}

// Two ways back to SOL, priced in dollars for the amount that was quoted.
function TradeRow({ snapshot, market }) {
  const trade = sellOrUnstake(snapshot); const solUsd = some(market.solUsd ?? snapshot.stats?.solPriceUsd, Number);
  const cost = trade && solUsd ? { sell: (trade.worth - trade.sell) * solUsd, unstake: (trade.worth - trade.unstake) * solUsd } : null;
  const usd = (v) => (v < 0 ? `$${fixed(-v, 2)} gain` : `$${fixed(v, 2)}`);
  const bought = some(market.buyVolume24hUsd, Number); const sold = some(market.sellVolume24hUsd, Number); const traded = (bought ?? 0) + (sold ?? 0);
  return <MarketRow
    id="dex-title"
    title="Turning rkuSOL back into SOL"
    reading={!trade ? null : trade.pct < 0 ? 'Sell and get SOL right away, or unstake for less and wait.' : 'Selling is the cheaper way out right now, and there is no wait.'}
    visuals={[
      cost ? <Bars title="Cost" hint={heading(`Cost to cash out ${whole(trade.size)} rkuSOL`, `Compared with the ${fixed(trade.worth, 2)} SOL it is worth in the pool. Selling is from a live Jupiter quote, and a larger amount can get a worse rate. Unstaking costs the pool's ${fixed(trade.feePct, 1)}% fee.`)} rows={[
        { label: 'Sell on Jupiter,', note: 'SOL right away', value: Math.max(0, cost.sell), text: usd(cost.sell), fill: better(cost.sell <= cost.unstake) },
        { label: 'Unstake,', note: 'SOL when the epoch ends', value: cost.unstake, text: usd(cost.unstake), fill: better(cost.unstake < cost.sell) },
      ]} /> : null,
      bought != null && sold != null && traded > 0 ? <Split title="Traded on Jupiter, last 24 hours" total={traded} parts={[
        { label: 'of rkuSOL bought', value: bought, text: `$${whole(bought)}`, fill: 'fill-lend' },
        { label: 'of rkuSOL sold', value: sold, text: `$${whole(sold)}`, fill: 'fill-other' },
      ]} /> : null,
    ]}
    raw={[
      ['Price', line(some(market.rkuSolUsd, (v) => `$${fixed(v, 2)}`), some(market.marketRateSol, (v) => `${fixed(v, 4)} SOL`))],
      ['Pool rate', some(market.poolRateSol, (v) => `${fixed(v, 4)} SOL`)],
      ['Selling against the pool rate', some(market.pegSpreadBps, (v) => `${signed(v / 100, 2)}%`)],
      ['24h volume', some(market.volume24hUsd, money)],
      ['Traders', some(market.traders24h, whole)],
    ]}
  />;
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
  const compared = compareUses(snapshot, 100); const next = nextMarket(snapshot);

  return <section id="markets" className="section" aria-labelledby="markets-title">
    {compared
      ? <><UseComparison snapshot={snapshot} /><h2 className="h3 mb-6 mt-20 lg:mt-24">Markets for rkuSOL</h2></>
      : <SectionHeader id="markets-title" title="Markets for rkuSOL." aside="Lending, fixed yield and trading, read from each protocol's public data." />}
    <div className="rule-top">
      {vault ? <LendRow snapshot={snapshot} vault={vault} /> : null}
      {exponent.map((exp) => <ExponentRow key={exp.vaultAddress} snapshot={snapshot} exp={exp} next={exp === next} />)}
      {market ? <TradeRow snapshot={snapshot} market={market} /> : null}
    </div>
  </section>;
}
