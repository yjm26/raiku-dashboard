import { useMemo, useState } from 'react';
import SectionHeader from './SectionHeader.jsx';
import { formatNumber } from '../data.js';

// Staking projection: stake N SOL → how much rkuSOL you receive, daily yield,
// points per day, and projected points over 30/90 days (1 rkuSOL = 1 point/day).
export default function ApyCalculator({ snapshot }) {
  const stats = snapshot?.stats || {};
  const [solInput, setSolInput] = useState('100');

  // A year ahead is better guessed from the last 30 days than from one epoch's reading.
  const averaged = Number(stats.apy30dPct) > 0;
  const apy = Number(averaged ? stats.apy30dPct : stats.apyPct);
  const apyFraction = Number.isFinite(apy) ? apy / 100 : null;
  const rate = Number(stats.rateSolPerRkuSol);
  const solPrice = Number(stats.solPriceUsd);

  const result = useMemo(() => {
    const sol = Number(solInput);
    if (!Number.isFinite(sol) || sol <= 0) return null;
    const rkuSol = Number.isFinite(rate) && rate > 0 ? sol / rate : null;
    const dailyYieldSol = apyFraction != null ? (sol * apyFraction) / 365 : null;
    const dailyPoints = rkuSol != null ? rkuSol : null; // 1 rkuSOL = 1 point/day
    const dailyYieldUsd = dailyYieldSol != null && Number.isFinite(solPrice) ? dailyYieldSol * solPrice : null;
    const proj30 = dailyPoints != null ? dailyPoints * 30 : null;
    const proj90 = dailyPoints != null ? dailyPoints * 90 : null;
    const proj365 = dailyPoints != null ? dailyPoints * 365 : null;
    return { sol, rkuSol, dailyYieldSol, dailyPoints, dailyYieldUsd, proj30, proj90, proj365 };
  }, [solInput, rate, apyFraction, solPrice]);

  const fmt = (v, opts) => (v == null || !Number.isFinite(Number(v))) ? '—' : formatNumber(Number(v), opts || { maximumFractionDigits: 2 });
  // Small SOL amounts need more decimals to stay meaningful.
  const fmtSol = (v) => (v == null ? '—' : `${fmt(v, { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 })} SOL`);
  const apyLabel = Number.isFinite(apy) ? `${formatNumber(apy, { maximumFractionDigits: 2 })}%` : 'the reported';
  const rateLabel = Number.isFinite(rate) && rate > 0 ? rate.toFixed(4) : 'the current';
  const points = (v) => (result ? fmt(v, { maximumFractionDigits: 0 }) : '—');

  const cells = [
    ['rkuSOL received', result ? fmt(result.rkuSol) : '—'],
    ['Daily yield', result ? fmtSol(result.dailyYieldSol) : '—'],
    ['Daily yield in USD', result && result.dailyYieldUsd != null ? `$${fmt(result.dailyYieldUsd)}` : '—'],
    ['Yield in a year', result && result.dailyYieldSol != null ? fmtSol(result.dailyYieldSol * 365) : '—'],
    ['Points per day', points(result?.dailyPoints)],
    ['Points in 30 days', points(result?.proj30)],
    ['Points in 90 days', points(result?.proj90)],
    ['Points in a year', points(result?.proj365)],
  ];

  return (
    <section id="calculator" className="section" aria-labelledby="apy-calc-title">
      <SectionHeader id="apy-calc-title" title="What a stake earns." aside={`At ${averaged ? 'the last 30 days’ average APY' : 'the reported APY'} of ${apyLabel}, with the balance left untouched.`} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <label htmlFor="stake-input" className="label block">You stake</label>
          <div className="relative mt-3">
            <input
              id="stake-input"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={solInput}
              onChange={(e) => setSolInput(e.target.value)}
              className="field h-16 pr-16 text-[28px] font-medium tabular-nums tracking-[-0.02em]"
              placeholder="100"
            />
            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[15px] font-medium text-ink">SOL</span>
          </div>
          <p className="m-0 mt-4 text-[14px] leading-[1.55] text-muted">
            1 rkuSOL is {rateLabel} SOL{Number.isFinite(solPrice) && solPrice > 0 ? ` and SOL is $${formatNumber(solPrice, { maximumFractionDigits: 2 })}` : ''}. Points assume 1 per rkuSOL per day. Yield compounds, so daily figures are approximate.
          </p>
        </div>
        <dl className="rule-top m-0 grid grid-cols-2 gap-x-6 sm:grid-cols-4" role="status" aria-live="polite">
          {cells.map(([label, value]) => (
            <div className="min-w-0 border-b border-rule py-5" key={label}>
              <dt className="label">{label}</dt>
              <dd className="m-0 mt-2 text-[20px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
