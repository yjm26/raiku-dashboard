import { useState } from 'react';

const Chevron = ({ open }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const date = (ms) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));

function FaqItem({ q, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return (
    <div className="border-b border-rule">
      <button
        type="button"
        id={`faq-${id}-button`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`faq-${id}`}
        className="flex w-full items-center justify-between gap-4 py-4 text-left text-[17px] font-medium text-ink transition-colors duration-150 hover:bg-surface-muted"
      >
        <span>{q}</span>
        <span className="shrink-0 text-muted"><Chevron open={open} /></span>
      </button>
      <div id={`faq-${id}`} role="region" aria-labelledby={`faq-${id}-button`} inert={!open} className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="pb-6 text-[15px] leading-[1.6] text-muted">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function FaqSection({ coverage, snapshot }) {
  const stats = snapshot?.stats || {};
  const ledger = snapshot?.ledger || null;
  const fmt = (v, opts) => (v == null || !Number.isFinite(Number(v))) ? '—' : new Intl.NumberFormat('en-US', opts || { maximumFractionDigits: 0 }).format(Number(v));
  const rate = stats.rateSolPerRkuSol != null ? Number(stats.rateSolPerRkuSol).toFixed(4) : '—';
  const poolShare = Number.isFinite(Number(stats.pdaShare)) ? `About ${fmt(stats.pdaShare)}%` : 'A large share';

  return (
    <section id="faq" className="min-w-0" aria-labelledby="faq-title">
      <h2 id="faq-title" className="h2 mb-9">Questions.</h2>
      <div className="rule-top">
        <FaqItem q="How are points calculated?" defaultOpen>
          {ledger
            ? <p className="m-0"><strong className="font-medium text-ink">1 point per rkuSOL per day actually held.</strong> Raiku&apos;s official holder card (Polyfeed) describes its score the same way: on-chain balance-days. Its card isn&apos;t live, though, so between its updates the numbers here run a little ahead. Every wallet&apos;s balance history is rebuilt from all {fmt(ledger.transactions)} rkuSOL transactions since launch, so buying more later or selling part of a position counts from the day it happened. A wallet that sells out stops earning but keeps its points: they stay in the total and on the leaderboard (marked &ldquo;left&rdquo;), and the wallet is listed under <strong className="font-medium text-ink">Former holders</strong>. The rebuilt balances are checked every day against on-chain balances{ledger.check ? ` (latest check: ${ledger.check.mismatches === 0 ? 'all match' : `${ledger.check.mismatches} wallets differ, so they fall back to a balance × days estimate`})` : ''}. These are estimates, not official Raiku points.</p>
            : <p className="m-0"><strong className="font-medium text-ink">Estimated points = balance × days held</strong> since first acquisition. Points track <strong className="font-medium text-ink">active holders only</strong>, so unstaked wallets stop accruing. Coverage: {coverage?.found ?? 0} of {coverage?.total ?? 0} real wallets tracked.</p>}
        </FaqItem>

        {snapshot?.lend ? <FaqItem q="Does rkuSOL in Jupiter Lend earn points?">
          <p className="m-0">Not on this page. Points here follow the balance in each wallet, and a deposit moves rkuSOL into Jupiter&apos;s vault. Raiku hasn&apos;t said whether its official points count deposits, so the dashboard doesn&apos;t guess. It does keep track of who deposited: all {fmt(snapshot.lend.transactions)} vault transactions are credited to the wallets that made them{snapshot.lend.check?.matches ? ', and together they match the vault balance exactly' : ''}. Those wallets are marked &ldquo;in Lend&rdquo;, not &ldquo;left&rdquo;.</p>
        </FaqItem> : null}

        {snapshot?.yt ? <FaqItem q="Do YT points on Exponent count?">
          <p className="m-0">Not in Raiku&apos;s official count so far. YT-rkuSOL staked on Exponent is rebuilt from all {fmt(snapshot.yt.transactions)} deposit and withdrawal transactions{snapshot.yt.markets?.length > 1 ? ` across ${snapshot.yt.markets.length} markets (${snapshot.yt.markets.map((m) => `${m.matured ? 'matured' : 'maturing'} ${date(m.maturityMs)}`).join(', ')})` : ''}, and checked against every YT position on-chain{snapshot.yt.check ? ` (latest check: ${snapshot.yt.check.mismatches === 0 ? 'all match' : `${snapshot.yt.check.mismatches} positions differ`})` : ''}. Exponent lists a {snapshot.yt.pointsPerYtDay}× Raiku points boost for staked YT, so the dashboard estimates {snapshot.yt.pointsPerYtDay} points per YT per day until each market matures. New markets are picked up on their own. A wallet&apos;s official points from Polyfeed (checked Oct 6) included none of its YT, so YT points get their own figure at the top and appear in the wallet lookup and the <strong className="font-medium text-ink">YT on Exponent</strong> tab, but not in the total or the points leaderboard.</p>
        </FaqItem> : null}

        <FaqItem q="Where does the data come from?">
          <p className="m-0"><strong className="font-medium text-ink">On-chain balances</strong> via Solana RPC (getProgramAccounts + getMultipleAccounts){ledger ? <>, and <strong className="font-medium text-ink">every rkuSOL transaction since launch</strong> for balance history and former holders</> : null}. <strong className="font-medium text-ink">TVL, rate, fees and validator</strong> from the stake pool account on-chain. <strong className="font-medium text-ink">APY and official holders</strong> from the Raiku staking API. <strong className="font-medium text-ink">Lending, trading and PT/YT figures</strong> from the public Jupiter and Exponent APIs; the trading rate is a live quote for selling rkuSOL. <strong className="font-medium text-ink">SOL price</strong> from CoinGecko.</p>
        </FaqItem>

        <FaqItem q="Where does the rkuSOL rate come from?">
          <p className="m-0">It&apos;s the stake pool&apos;s own exchange rate, read from its account on-chain: the SOL in the pool divided by the rkuSOL in circulation. It rises every epoch as staking rewards are added. Current: <strong className="font-medium text-ink">{rate} SOL per rkuSOL</strong>, so 1 SOL staked ≈ {(stats.rateSolPerRkuSol ? (1 / Number(stats.rateSolPerRkuSol)).toFixed(4) : '—')} rkuSOL.</p>
        </FaqItem>

        <FaqItem q="Why are holders different from real wallets?">
          <p className="m-0"><strong className="font-medium text-ink">Holders</strong> counts every token account owner, including pools and programs. <strong className="font-medium text-ink">Real wallets</strong> only counts personal wallets. Addresses controlled by a program, such as pools, lending markets, vaults and multisigs, are left out: they have no private key, so no person holds them directly. {poolShare} of supply sits in these program accounts.</p>
        </FaqItem>
      </div>
    </section>
  );
}
