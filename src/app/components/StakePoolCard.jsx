import { useEffect, useRef, useState } from 'react';
import SectionHeader from './SectionHeader.jsx';
import Tooltip from './Tooltip.jsx';
import { epochCountdown, fetchEpochStatus, formatDuration } from '../epoch.js';
import { formatAddress, formatNumber } from '../data.js';

const REFRESH_MS = 10 * 60 * 1000;
const TICK_MS = 30 * 1000;
const pct = (value, digits = 2) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value)}%`;
const same = (a, b) => Math.abs(a - b) < 1e-9;

// Live epoch position: fetched on mount, every 10 minutes, and again once the epoch runs out.
function useEpoch() {
  const [status, setStatus] = useState({ state: 'loading', data: null });
  const [now, setNow] = useState(() => Date.now());
  const load = useRef(() => {});
  const lastLoad = useRef(0);
  useEffect(() => {
    let active = true;
    load.current = () => {
      lastLoad.current = Date.now();
      fetchEpochStatus()
        .then((data) => { if (active) setStatus({ state: 'ready', data }); })
        .catch(() => { if (active) setStatus((prev) => (prev.data ? prev : { state: 'error', data: null })); });
    };
    load.current();
    const refresh = setInterval(() => load.current(), REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => { active = false; clearInterval(refresh); clearInterval(tick); };
  }, []);
  const countdown = status.data ? epochCountdown(status.data, now) : null;
  const ended = countdown ? countdown.secondsLeft <= 0 : false;
  useEffect(() => {
    if (ended && Date.now() - lastLoad.current > 60_000) load.current();
  }, [ended, now]);
  return { state: status.state, countdown };
}

function poolFacts(pool) {
  const { fees } = pool;
  const facts = [{ label: 'Fee on rewards', value: pct(fees.rewardsPct), hint: 'The pool keeps this share of staking rewards each epoch. The rkuSOL rate already reflects it.' }];
  facts.push(...(same(fees.solDepositPct, fees.stakeDepositPct)
    ? [{ label: 'Deposit fee', value: pct(fees.solDepositPct), hint: 'Charged when staking SOL or a stake account into the pool.' }]
    : [{ label: 'SOL deposit fee', value: pct(fees.solDepositPct), hint: 'Charged when staking SOL into the pool.' }, { label: 'Stake deposit fee', value: pct(fees.stakeDepositPct), hint: 'Charged when depositing a stake account into the pool.' }]));
  const redeem = 'Charged when redeeming rkuSOL at the stake pool. Swapping on an exchange uses the market price instead.';
  facts.push(...(same(fees.solWithdrawalPct, fees.stakeWithdrawalPct)
    ? [{ label: 'Withdrawal fee', value: pct(fees.solWithdrawalPct), hint: redeem }]
    : [{ label: 'SOL withdrawal fee', value: pct(fees.solWithdrawalPct), hint: redeem }, { label: 'Stake withdrawal fee', value: pct(fees.stakeWithdrawalPct), hint: redeem }]));

  const validators = pool.validators || [];
  if (validators.length === 1) {
    const [v] = validators;
    facts.push({ label: 'Validator', value: `${v.name || formatAddress(v.voteAccount)}${v.delinquent ? ' (delinquent)' : ''}`, hint: `All of the pool's stake is delegated to this validator, vote account ${formatAddress(v.voteAccount, 6, 6)}.` });
    if (v.commissionPct != null) facts.push({ label: 'Validator commission', value: pct(v.commissionPct), hint: "The validator's cut of staking rewards, taken before rewards reach the pool." });
    if (v.totalStakeSol > 0) {
      const sol = (value) => `${formatNumber(value, { maximumFractionDigits: 0 })} SOL`;
      facts.push({ label: 'Validator total stake', value: sol(v.totalStakeSol), hint: 'All SOL staked with this validator: the rkuSOL pool plus everyone staking with it directly. Read on-chain.' });
      facts.push({ label: 'Staked via rkuSOL', value: pct(v.activeStakeSol / v.totalStakeSol * 100, 1), hint: `The rkuSOL pool's ${sol(v.activeStakeSol)} as a share of the validator's ${sol(v.totalStakeSol)}.` });
    }
  } else if (validators.length > 1) {
    facts.push({ label: 'Validators', value: String(validators.length), hint: `The pool's stake is spread across ${validators.length} validators.` });
  }

  if (pool.rate && pool.previousRate) {
    const change = (pool.rate / pool.previousRate - 1) * 100;
    facts.push({ label: 'Last rate increase', value: `${change >= 0 ? '+' : '−'}${pct(Math.abs(change), 4)}`, hint: `The rkuSOL rate went from ${pool.previousRate.toFixed(6)} to ${pool.rate.toFixed(6)} SOL when the pool added rewards in epoch ${pool.lastUpdateEpoch}.` });
  }
  for (const change of pool.pendingFees || []) {
    facts.push({ label: 'Scheduled change', value: `${change.fee} → ${pct(change.pct)}`, hint: change.epochs === 1 ? 'Takes effect after the next epoch boundary.' : 'Takes effect after two epoch boundaries.' });
  }
  return facts;
}

function Countdown({ state, countdown }) {
  if (!countdown) {
    return state === 'error'
      ? <p className="m-0 text-[14px] text-muted" role="status">Live epoch data is unavailable right now.</p>
      : <div aria-hidden="true"><span className="skeleton block h-3.5 w-20" /><span className="skeleton mt-4 block h-[36px] w-40" /><span className="skeleton mt-6 block h-1.5 w-full" /></div>;
  }
  const done = Math.min(100, Math.floor(countdown.progress * 100));
  const ended = countdown.secondsLeft <= 0;
  return <div role="timer">
    <p className="label m-0"><Tooltip label={`Epoch ${countdown.epoch}`} hint={`Solana runs in epochs, currently about ${Math.round(countdown.epochHours)} hours each. Staking rewards are counted per epoch.`} placement="bottom" /></p>
    <p className="m-0 mt-4 text-[44px] font-medium leading-none tracking-[-0.03em] text-ink">{ended ? 'Now' : <><span className="text-muted">≈ </span>{formatDuration(countdown.secondsLeft)}</>}</p>
    <p className="m-0 mt-2 text-[14px] text-muted">{ended ? `Epoch ${countdown.epoch + 1} is starting` : `until epoch ${countdown.epoch + 1}`}</p>
    <div className="mt-7 grid grid-cols-10 gap-1" role="progressbar" aria-label={`Epoch ${countdown.epoch} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={done}>
      {Array.from({ length: 20 }, (_, i) => <span key={i} className={`block h-[18px] ${done >= (i + 1) * 5 ? 'fill-lend' : done > i * 5 ? 'fill-exponent' : 'fill-wallets'}`} />)}
    </div>
    <p className="label m-0 mt-3">{done}% of epoch {countdown.epoch} done</p>
  </div>;
}

export default function StakePoolCard({ pool }) {
  return pool ? <StakePoolPanel pool={pool} /> : null;
}

function StakePoolPanel({ pool }) {
  const { state, countdown } = useEpoch();
  return <section id="pool" className="section" aria-labelledby="stake-pool-title">
    <SectionHeader id="stake-pool-title" title="The stake pool." aside="The rkuSOL rate goes up once per epoch, when the pool adds the rewards of the epoch that just ended." />
    <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="crop border border-rule-strong p-5 sm:p-7">
        <Countdown state={state} countdown={countdown} />
        <p className="m-0 mt-6 text-[14px] leading-[1.55] text-muted">Time left is estimated from recent block times.</p>
      </div>
      <dl className="rule-top m-0 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
        {poolFacts(pool).map((fact) => <div className="min-w-0 border-b border-rule py-5" key={fact.label}>
          <dt className="label"><Tooltip label={fact.label} hint={fact.hint} placement="bottom" /></dt>
          <dd className="m-0 mt-2 text-[20px] font-medium leading-tight tabular-nums tracking-[-0.012em] text-ink">{fact.value}</dd>
        </div>)}
      </dl>
    </div>
  </section>;
}
