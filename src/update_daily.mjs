import fs from 'node:fs';
import { sleep } from './rpc.mjs';
import { p, SRC } from './paths.mjs';
import { exchangeRate, fetchRaikuStats, fetchRaikuValidator } from './raiku_api.mjs';
import { isProgramDerived } from './solana_address.mjs';
import { fetchStakePool } from './stake_pool.mjs';
import { fetchDefiMarketData } from './defi_market.mjs';

// Daily update: refresh balances (1 RPC call), reuse cached firstSeen (never changes),
// regenerate public/data/dashboard.json. Run: node src/update_daily.mjs

const MINT = 'rkubjTrZYioRSeXwDnhwGQzvW3qkcin72JSxUt3WMVp';
const STAKE_POOL = 'ERhozr6u9drmAANXGRNP1oh3quSqPKEwioKH5b8v9Kkt';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const DECIMALS = 9;

const RPC_URLS = [
  'https://gabriela-n6xhfi-fast-mainnet.helius-rpc.com',
  'https://api.mainnet-beta.solana.com',
];
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE = 58n;
function b58encode(raw) {
  let n = 0n;
  for (const b of raw) n = n * 256n + BigInt(b);
  let out = '';
  while (n > 0n) { out = ALPHABET[Number(n % BASE)] + out; n /= BASE; }
  let pad = 0;
  for (const b of raw) { if (b !== 0) break; pad++; }
  return '1'.repeat(pad) + out;
}

async function rpcCall(url, method, params) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 90_000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now() % 100000, method, params }),
      signal: ctrl.signal,
    });
    const j = await r.json();
    if (j.error) throw new Error(JSON.stringify(j.error).slice(0, 150));
    return j.result;
  } finally { clearTimeout(t); }
}
async function rpc(method, params) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    for (const url of RPC_URLS) {
      try { return await rpcCall(url, method, params); }
      catch (e) { lastErr = e; }
      await sleep(350);
    }
  }
  throw lastErr || new Error(`${method} failed`);
}

// Balances plus the slot they were read at (the ledger check compares at that exact slot).
async function fetchHolderAccounts() {
  const res = await rpc('getProgramAccounts', [
    TOKEN_PROGRAM,
    {
      encoding: 'base64',
      withContext: true,
      dataSlice: { offset: 32, length: 40 },
      filters: [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: MINT } }],
    },
  ]);
  const out = [];
  for (const item of res.value) {
    const dataB64 = Array.isArray(item.account.data) ? item.account.data[0] : item.account.data;
    const raw = Buffer.from(dataB64, 'base64');
    const owner = b58encode(raw.subarray(0, 32));
    const amount = Number(raw.readBigUInt64LE(32));
    if (amount > 0) out.push({ owner, amount });
  }
  return { accounts: out, slot: res.context.slot };
}

async function fetchSolPriceUsd() {
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    const data = await r.json();
    const usd = Number(data?.solana?.usd);
    return Number.isFinite(usd) && usd > 0 ? usd : null;
  } catch { return null; }
}

(async () => {
  console.log('[1/4] Fetch balances (getProgramAccounts)...');
  const { accounts, slot: balancesSlot } = await fetchHolderAccounts();
  const perOwner = new Map();
  for (const { owner, amount } of accounts) perOwner.set(owner, (perOwner.get(owner) || 0) + amount);
  const supplyRaw = [...perOwner.values()].reduce((a, b) => a + b, 0);
  const supplyUi = supplyRaw / 10 ** DECIMALS;
  console.log(`  ${perOwner.size} owners, supply ${supplyUi.toFixed(2)}`);

  console.log('[2/4] Load cached firstSeen...');
  const firstSeen = JSON.parse(fs.readFileSync(p('firstseen.json'), 'utf8'));

  console.log('[3/4] Classify PDA (fresh owner info)...');
  const SYSTEM_PROGRAM = '11111111111111111111111111111111';
  const owners = [...perOwner.keys()];
  const info = {};
  let unknown = 0;
  for (let i = 0; i < owners.length; i += 50) {
    const batch = owners.slice(i, i + 50);
    let res;
    try { res = await rpc('getMultipleAccounts', [batch, { encoding: 'jsonParsed' }]); }
    catch { res = []; }
    const arr = Array.isArray(res) ? res : (res?.value || []);
    const missing = [];
    for (let j = 0; j < batch.length; j++) {
      const acc = arr[j];
      if (!acc || typeof acc === 'string') { missing.push(batch[j]); continue; }
      info[batch[j]] = { program: acc.owner || '', executable: !!acc.executable };
    }
    // Retry missing (rate-limit / transient failures) before labeling as closed/pool
    if (missing.length) {
      await sleep(600);
      try {
        const r2 = await rpc('getMultipleAccounts', [missing, { encoding: 'jsonParsed' }]);
        const arr2 = Array.isArray(r2) ? r2 : (r2?.value || []);
        for (let j = 0; j < missing.length; j++) {
          const acc = arr2[j];
          if (acc && typeof acc === 'object') {
            info[missing[j]] = { program: acc.owner || '', executable: !!acc.executable };
          } else { unknown++; }
        }
      } catch { unknown += missing.length; }
    }
    await sleep(400);
  }
  if (unknown) console.log(`  ⚠ ${unknown} owners unfetchable after retry (closed/pool)`);
  let pdaLabels = {};
  try { pdaLabels = JSON.parse(fs.readFileSync(p('pda_labels.json'), 'utf8')); } catch {}
  const stats = await fetchRaikuStats(MINT);
  const solPriceUsd = await fetchSolPriceUsd();
  const tvlLamports = Number(stats.tvlLamports) || 0;
  const tvlSol = tvlLamports / 1e9;
  console.log(`  SOL price: ${solPriceUsd} | TVL: ${tvlSol.toFixed(2)} SOL`);
  const launch = new Date(stats.launchDate || '2026-05-11T21:00:00Z').getTime();

  // Stake pool facts (fees, validators) straight from the pool account; optional.
  let stakePool = null;
  try {
    stakePool = await fetchStakePool({ poolAddress: stats.poolAddress || STAKE_POOL, mint: MINT, raikuValidator: await fetchRaikuValidator() });
    console.log(`  stake pool: fee ${stakePool?.fees.rewardsPct}% | validators ${stakePool?.validators.length} | epoch ${stakePool?.lastUpdateEpoch}`);
  } catch (e) { console.log('  stake pool ERR', e.message); }

  // Live DeFi & DEX peg data (Jupiter Lend vault, Jupiter price/peg, Exponent active market); optional.
  let defiMarket = null;
  try {
    defiMarket = await fetchDefiMarketData({ mint: MINT, poolRateSol: exchangeRate(stats, supplyUi) });
    const jl = defiMarket.jupiterLend;
    const mk = defiMarket.market;
    console.log(`  defi: jupLend=${jl ? `${jl.collateralAmount?.toFixed(0)} rkuSOL / $${(jl.borrowAmount / 1e6).toFixed(2)}M USDC (${jl.totalPositions} pos)` : 'none'} | peg=${mk?.pegSpreadBps != null ? `${mk.pegSpreadBps.toFixed(1)} bps` : 'n/a'} | expMarkets=${defiMarket.exponentMarkets?.length ?? 0}`);
  } catch (e) { console.log('  defi market ERR', e.message); }

  console.log('[4/4] Build holders_full + regenerate dashboard...');
  const holders = [...perOwner.entries()].map(([owner, amt]) => {
    const prog = info[owner]?.program;
    const derived = isProgramDerived(owner);
    return {
      owner,
      amountUi: amt / 10 ** DECIMALS,
      share: amt / supplyRaw,
      // Fresh check each run: program-derived (off-curve) owners are never wallets;
      // otherwise system program => real wallet, anything else (pools/PDAs) is
      // excluded. Unknown/unfetchable owners start as non-wallet until verified.
      isPda: derived || (prog && prog !== SYSTEM_PROGRAM) || !prog ? true : false,
      ...(prog && prog !== SYSTEM_PROGRAM ? { pdaProgram: prog } : {}),
      ...(derived ? { programDerived: true } : {}),
    };
  }).sort((a, b) => b.amountUi - a.amountUi);

  // Verify unfetchable owners via getTokenAccountsByOwner (authoritative) —
  // wallets mislabeled as closed due to transient RPC failures are recovered.
  const { verifyUnfetchableOwners, applyVerifiedClassification } = await import('./verify_wallets.mjs');
  const vcache = await verifyUnfetchableOwners(holders);
  const reclassed = applyVerifiedClassification(holders, vcache);
  if (reclassed) console.log(`  ✓ ${reclassed} mislabeled owners recovered as real wallets`);

  const combined = {
    fetchedAt: new Date().toISOString(),
    mint: MINT,
    supplyUi,
    solPriceUsd,
    stats: {
      ...stats,
      tvlSol,
      tvlUsd: Number.isFinite(solPriceUsd) ? tvlSol * solPriceUsd : null,
      rateSolPerRkuSol: exchangeRate(stats, supplyUi),
    },
    stakePool,
    defiMarket,
    holders,
  };
  fs.writeFileSync(p('holders_full.json'), JSON.stringify(combined, null, 1));

  // Holder ledger: every rkuSOL transaction since launch, checked against the balances above.
  try {
    const { updateLedger } = await import('./update_ledger.mjs');
    const currentBalances = Object.fromEntries([...perOwner].map(([owner, amount]) => [owner, String(amount)]));
    const result = await updateLedger({ mint: MINT, currentBalances, balancesSlot, now: Math.floor(Date.now() / 1000) });
    if (result) console.log(`  ledger: +${result.added} tx | mismatches ${result.mismatches.length} | chain breaks ${result.ledger.chainBreaks.length}`);
    else console.log('  ledger: not built yet, skipped');
  } catch (e) { console.log('  ledger ERR', e.message); }

  // Staked YT-rkuSOL on Exponent (all tracked maturities), checked against live positions.
  try {
    const { updateAllYtLedgers } = await import('./update_yt_ledger.mjs');
    const results = await updateAllYtLedgers({ now: Math.floor(Date.now() / 1000) });
    if (results.length) {
      for (const r of results) {
        console.log(`  YT ledger (${r.name}): +${r.added} tx | mismatches ${r.mismatches.length} | breaks ${r.ledger.breaks.length}`);
      }
    } else console.log('  YT ledger: not built yet, skipped');
  } catch (e) { console.log('  YT ledger ERR', e.message); }

  // Update today's history point (for APY/TVL/Supply/Rate trend charts) before regenerating the snapshot.
  try {
    const HISTORY = p('history.json');
    let history = [];
    try { history = JSON.parse(fs.readFileSync(HISTORY, 'utf8')); } catch {}
    if (!Array.isArray(history)) history = [];
    const today = new Date().toISOString().slice(0, 10);
    const tvlLamports = Number(stats.tvlLamports) || 0;
    const todayEntry = {
      date: today,
      tvlSol: tvlLamports / 1e9,
      apy: Number(stats.latestApy ?? stats.latest_apy) || null,
      avgApy: Number(stats.avgApy ?? stats.avg_apy) || null,
      supply: supplyUi,
      rate: exchangeRate(stats, supplyUi),
      holders: perOwner.size,
      realWallets: holders.filter((h) => !h.isPda).length,
    };
    const existingIdx = history.findIndex((h) => h.date === today);
    if (existingIdx >= 0) {
      history[existingIdx] = todayEntry;
      console.log(`history: updated ${today}, total ${history.length} points`);
    } else {
      history.push(todayEntry);
      // keep last 180 days
      history = history.slice(-180);
      console.log(`history: appended ${today}, total ${history.length} points`);
    }
    fs.writeFileSync(HISTORY, JSON.stringify(history, null, 1));
  } catch (e) { console.log('history append ERR', e.message); }

  // regenerate dashboard
  const { execSync } = await import('node:child_process');
  execSync(`node "${SRC}/generate_dashboard3.mjs"`, { stdio: 'inherit' });

  console.log('DONE. dashboard refreshed.');
})();
