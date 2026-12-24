import { useState } from 'react';
import { Bar } from './Bars.jsx';
import SectionHeader from './SectionHeader.jsx';
import Switch from './Switch.jsx';
import Tooltip from './Tooltip.jsx';
import { formatNumber } from '../data.js';
import { MAX_DAYS, YT_YIELD_FEE, compareUses, ptPaysFrom } from '../strategies.js';

const whole = (v) => formatNumber(v, { maximumFractionDigits: 0 });
const day = (ms) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
// Small amounts keep enough decimals to tell the options apart.
const digits = (v) => (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 0.1 ? 2 : 4);
const sol = (v, places = digits(v)) => formatNumber(v, { minimumFractionDigits: places, maximumFractionDigits: places });
const signed = (v, places) => `${v < 0 ? '−' : '+'}${sol(Math.abs(v), places)}`;
const usd = (v) => `$${formatNumber(v, { minimumFractionDigits: v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 })}`;

const inDays = (n) => (Math.round(n) === 1 ? '1 day' : `${whole(n)} days`);

// Each use in a few words: `note` is the catch, `hint` the full explanation.
function describe(use, plan) {
  const end = plan.market ? day(plan.market.maturityMs) : null; const early = plan.stage === 'before';
  if (use.key === 'hold') return { name: 'Hold', note: 'yield changes every epoch', hint: `The stake keeps earning, here at ${formatNumber(plan.apy)}% a year, its average over the last 30 days.` };
  if (use.key === 'pt') return { name: 'Lock it with PT', note: early ? 'sold early, price can move' : plan.stage === 'after' ? `fixed to ${end}, then held` : `fixed, if kept to ${end}`,
    hint: `Swap it for PT-rkuSOL, which pays out a set amount of SOL on ${end}. ${early ? "The bar has it sold early, at today's market rate; the real price can be higher or lower." : plan.stage === 'after' ? 'The bar has the payout kept as rkuSOL after that.' : 'Sold earlier, PT goes at the market price.'} PT earns no points.` };
  if (use.key === 'yt') return { name: 'Hold and add YT', note: early ? 'YT sold early, price can move' : `YT ends at 0 on ${end}`,
    hint: `Spend ${sol(use.cost)} SOL more on YT-rkuSOL for the same amount. It collects the yield, less Exponent's 5.5% cut, and the points boost, and is worth nothing on ${end}. The bar counts its cost${early ? `, and the ${sol(use.back)} SOL it would sell for at today's market rate` : ''}.` };
  return {
    name: 'Borrow against it', note: use.liquidation ? `liquidated near SOL ${usd(use.liquidation.solUsd)}` : 'can be liquidated',
    hint: `Deposit it in Jupiter Lend and borrow ${whole(use.ltvPct)}% of its value, the average there: ${usd(use.loanUsd)} in USDC to use elsewhere. The bar is what the stake adds after loan interest.`,
  };
}

// "Until Jan 14, PT adds the most: 0.38 SOL, against 0.29 for holding."
export function useSentence(plan) {
  const find = (key) => plan.uses.find((use) => use.key === key);
  const hold = find('hold'); const best = find(plan.best);
  const names = { hold: 'holding', pt: 'locking the yield with PT', yt: 'adding YT', lend: 'borrowing against it' };
  const until = plan.stage === 'at' ? `Until ${day(plan.endMs)}` : `Over ${inDays(plan.days)}`;
  const places = digits(best.net);
  if (best === hold) return `${until}, holding adds the most SOL: ${sol(hold.net, places)}.`;
  const lost = best.points != null && best.points < hold.points ? ` It gives up about ${whole(hold.points - best.points)} points.` : '';
  return `${until}, ${names[best.key]} adds the most SOL: ${sol(best.net, places)}, against ${sol(hold.net, places)} for holding.${lost}`;
}

// One thing to know about each use, in the order of the rows.
function tips(plan, from) {
  const end = plan.market ? day(plan.market.maturityMs) : null;
  return plan.uses.map((use) => {
    if (use.key === 'hold') return ['Hold', from > 1 ? `Best for a short stake. Under ${from} days, PT's fees cost more than it gains.` : 'The simple one: nothing to buy, sell or pay back.'];
    if (use.key === 'pt') return ['PT', `Fixed only if you keep it to ${end}. Sold early, the price can move. No points while locked.`];
    if (use.key === 'yt') return ['YT', `A bet on points. It ends at 0 on ${end}, and Exponent keeps ${formatNumber(YT_YIELD_FEE * 100, { maximumFractionDigits: 1 })}% of its yield.`];
    return ['Borrow', use.liquidation ? `Gives you USDC to use, but the loan starts getting liquidated if SOL falls to about ${usd(use.liquidation.solUsd)}.` : 'Gives you USDC to use, but the loan can be liquidated if SOL falls.'];
  });
}

function Row({ use, plan, topSol, topPoints, places }) {
  const text = describe(use, plan); const best = use.key === plan.best;
  const scale = (value, top) => (top > 0 ? Math.max(0, value) / top : 0);
  const own = use.points == null ? null : use.points - (use.ytPoints ?? 0);
  return <div role="row" className="grid gap-x-10 gap-y-2.5 border-b border-rule py-5 lg:grid-cols-[230px_minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:py-4">
    <div role="rowheader" className="min-w-0">
      <span className="text-[18px] font-medium leading-tight tracking-[-0.014em] text-ink"><Tooltip label={text.name} hint={text.hint} placement="bottom" /></span>
      <span className="mt-0.5 block text-[13px] leading-[1.4] text-muted">{text.note}</span>
    </div>
    <div role="cell" className="flex min-w-0 items-center gap-3">
      <Bar className="flex-1" height="h-9 lg:h-11" parts={[{ width: scale(use.net, topSol), fill: best ? 'fill-lend' : 'fill-other' }]} />
      <span className={`w-[104px] shrink-0 whitespace-nowrap tabular-nums text-ink ${best ? 'font-medium' : ''}`}><span className="text-[22px] leading-none tracking-[-0.02em] lg:text-[26px]">{signed(use.net, places)}</span> <span className="text-[13px]">SOL</span></span>
    </div>
    <div role="cell" className="flex min-w-0 items-center gap-3">
      {own == null
        ? <span className="flex h-6 flex-1 items-center border border-dashed border-[var(--rule-strong)] px-2.5 text-[13px] text-muted lg:h-11">Raiku hasn&apos;t said if deposits count</span>
        : <Bar className="flex-1" height="h-6 lg:h-11" parts={[{ width: scale(own, topPoints), fill: 'fill-other' }, { width: scale(use.ytPoints ?? 0, topPoints), fill: 'fill-exponent' }]} />}
      <span className="w-[104px] shrink-0 whitespace-nowrap tabular-nums text-ink lg:w-[72px]"><span className="text-[17px] leading-none tracking-[-0.012em]">{own == null ? '?' : whole(use.points)}</span> <span className="text-[13px] lg:hidden">points</span></span>
    </div>
  </div>;
}

export default function UseComparison({ snapshot }) {
  const [input, setInput] = useState('100');
  // 'end' is the next Exponent maturity; anything else is a number of days.
  const [period, setPeriod] = useState('end');
  const base = compareUses(snapshot, 100);
  if (!base) return null;
  const toEnd = Math.round(base.days);
  // The maturity is part of a day away, so its own rounded number of days means the maturity itself.
  const days = period === 'end' || Number(period) === toEnd ? null : period === '' ? 0 : period;
  const plan = compareUses(snapshot, input, days);
  const shown = plan ?? compareUses(snapshot, input) ?? compareUses(snapshot, 100, days) ?? base;
  const added = shown.stage === 'at' ? `by ${day(shown.endMs)}` : `in ${inDays(shown.days)}`;
  const presets = [['end', base.market ? `To ${day(base.endMs)}` : inDays(base.days)], ['30', '30 days'], ['90', '90 days'], ['365', '1 year']].filter(([value]) => value === 'end' || Number(value) !== toEnd);
  const problem = plan ? null : compareUses(snapshot, input) ? `Enter 1 to ${whole(MAX_DAYS)} days.` : 'Enter an amount above 0.';
  const topSol = Math.max(...shown.uses.map((use) => use.net), 0);
  const topPoints = Math.max(...shown.uses.map((use) => use.points ?? 0), 0);
  // Prices are for small trades; a large one moves them.
  const crowded = shown.market?.liquidityRkuSol > 0 && shown.amount > shown.market.liquidityRkuSol / 10;
  const boosted = shown.uses.some((use) => use.ytPoints > 0);

  return <>
    <SectionHeader id="markets-title" title={`What ${formatNumber(shown.amount, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} rkuSOL can do.`} aside={useSentence(shown)} />
    <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
      <div>
        <label htmlFor="uses-input" className="label block">Your rkuSOL</label>
        <input id="uses-input" type="number" min="0" step="any" inputMode="decimal" value={input} onChange={(event) => setInput(event.target.value)} className="field mt-2 !w-[130px] text-[17px] font-medium tabular-nums" />
      </div>
      <div>
        <label htmlFor="uses-days" className="label block">For how many days</label>
        <input id="uses-days" type="number" min="1" max={MAX_DAYS} step="1" inputMode="numeric" value={period === 'end' ? toEnd : period} onChange={(event) => setPeriod(event.target.value)} className="field mt-2 !w-[130px] text-[17px] font-medium tabular-nums" />
      </div>
      <div className="lg:pb-2"><Switch label="Common periods" value={days == null ? 'end' : String(period)} onChange={setPeriod} options={presets} /></div>
      <p className="m-0 text-[14px] leading-tight text-muted lg:pb-3.5" role="status">{problem ?? `${sol(shown.sol, 2)} SOL${shown.solUsd ? `, ${usd(shown.sol * shown.solUsd)}` : ''}`}</p>
    </div>
    <div className="rule-top" role="table" aria-label="Uses compared">
      <div role="row" className="label hidden gap-x-10 border-b border-rule py-3 lg:grid lg:grid-cols-[230px_minmax(0,1.25fr)_minmax(0,1fr)]">
        <span role="columnheader">Use</span><span role="columnheader">SOL added {added}</span><span role="columnheader">Points, estimated</span>
      </div>
      <p className="label m-0 border-b border-rule py-3 lg:hidden">Added {added}</p>
      {shown.uses.map((use) => <Row key={use.key} use={use} plan={shown} topSol={topSol} topPoints={topPoints} places={digits(topSol)} />)}
    </div>
    <ul className="m-0 mt-6 grid list-none gap-x-10 gap-y-5 p-0 sm:grid-cols-2 lg:grid-cols-4" aria-label="Good to know">
      {tips(shown, ptPaysFrom(snapshot)).map(([name, text]) => <li key={name} className="min-w-0"><span className="label block">{name}</span><span className="mt-1.5 block text-[14px] leading-[1.5] text-ink">{text}</span></li>)}
    </ul>
    <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 text-[13px] leading-[1.5] text-muted">
      {boosted ? <span className="flex items-baseline gap-2"><span className="fill-exponent block h-2.5 w-2.5 shrink-0" aria-hidden="true" />Only if Exponent&apos;s {snapshot.yt?.pointsPerYtDay ?? shown.market.ytMultiplier}× boost counts. Raiku&apos;s official count had no YT points on Oct 6.</span> : null}
      <span>Estimates, not promises: today&apos;s rates and SOL price stay the same, Exponent&apos;s fees are counted, price impact isn&apos;t.{crowded ? ` Exponent has about ${whole(shown.market.liquidityRkuSol)} rkuSOL of liquidity, so a trade this size would get a worse price than shown.` : ''}</span>
    </div>
  </>;
}
