// Live DeFi & market data for rkuSOL: Jupiter Lend vault, Jupiter DEX peg/volume,
// and active Exponent Finance markets. Public endpoints only — no API keys.

const SOL_MINT = 'So11111111111111111111111111111111111111112';

const JUP_LEND_URLS = [
  'https://lite-api.jup.ag/lend/v1/borrow/vaults',
  'https://api.jup.ag/lend/v1/borrow/vaults',
];

async function fetchJson(url, timeoutMs = 15_000) {
  const r = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.json();
}

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Normalize one Jupiter Lend borrow vault entry for rkuSOL collateral.
 * Jupiter Lend (Fluid) scales:
 * - collateralFactor / liquidationThreshold / liquidationMaxLimit: 1e3 = 100% (divide by 10 -> %)
 * - borrowRate / supplyRate / liquidationPenalty: 1e4 = 100% (divide by 100 -> %)
 */
export function parseJupiterLendVault(vault) {
  if (!vault || !vault.supplyToken || !vault.borrowToken) return null;
  const supDec = Number(vault.supplyToken.decimals ?? 9);
  const borDec = Number(vault.borrowToken.decimals ?? 6);
  const collateralAmount = num(vault.totalSupply) != null ? Number(vault.totalSupply) / 10 ** supDec : null;
  const borrowAmount = num(vault.totalBorrow) != null ? Number(vault.totalBorrow) / 10 ** borDec : null;
  const collateralPrice = num(vault.supplyToken.price);
  const borrowPrice = num(vault.borrowToken.price);
  const collateralUsd = collateralAmount != null && collateralPrice != null ? collateralAmount * collateralPrice : null;
  const borrowUsd = borrowAmount != null && borrowPrice != null ? borrowAmount * borrowPrice : null;
  const ltvPct = collateralUsd && borrowUsd != null ? (borrowUsd / collateralUsd) * 100 : null;
  const borrowLimitAmount = num(vault.borrowLimit) != null ? Number(vault.borrowLimit) / 10 ** borDec : null;
  const borrowableAmount = num(vault.borrowable) != null ? Number(vault.borrowable) / 10 ** borDec : null;
  const borrowLimitUtilPct = borrowLimitAmount && borrowAmount != null ? (borrowAmount / borrowLimitAmount) * 100 : null;

  return {
    id: vault.id ?? null,
    address: vault.address ?? null,
    collateralSymbol: vault.supplyToken.uiSymbol || vault.supplyToken.symbol || 'rkuSOL',
    borrowSymbol: vault.borrowToken.uiSymbol || vault.borrowToken.symbol || 'USDC',
    collateralAmount,
    collateralUsd,
    borrowAmount,
    borrowUsd,
    ltvPct,
    borrowAprPct: num(vault.borrowRate) != null ? Number(vault.borrowRate) / 100 : null,
    supplyAprPct: num(vault.supplyRate) != null ? Number(vault.supplyRate) / 100 : null,
    collateralFactorPct: num(vault.collateralFactor) != null ? Number(vault.collateralFactor) / 10 : null,
    liquidationThresholdPct: num(vault.liquidationThreshold) != null ? Number(vault.liquidationThreshold) / 10 : null,
    liquidationPenaltyPct: num(vault.liquidationPenalty) != null ? Number(vault.liquidationPenalty) / 100 : null,
    totalPositions: num(vault.totalPositions),
    borrowLimitAmount,
    borrowableAmount,
    borrowLimitUtilPct,
  };
}

export async function fetchJupiterLendVault(mint) {
  let lastErr;
  for (const url of JUP_LEND_URLS) {
    try {
      const data = await fetchJson(url);
      const list = Array.isArray(data) ? data : (data?.vaults || data?.data || []);
      const matching = list
        .filter((v) => v?.supplyToken?.address === mint)
        .map(parseJupiterLendVault)
        .filter(Boolean)
        .sort((a, b) => (b.collateralAmount ?? 0) - (a.collateralAmount ?? 0));
      return matching[0] ?? null;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Jupiter Lend API failed');
}

// Size of the test trade behind the market rate, in rkuSOL (raw units have 9 decimals).
const QUOTE_SIZE = 10;

/**
 * DEX rate vs the stake pool's rate, plus 24h stats. The rate comes from a live quote for selling
 * rkuSOL. Dividing Jupiter's two USD prices doesn't work: rkuSOL's is from its last trade, often hours
 * old, while SOL's is current, so the ratio mostly shows how far SOL moved in between.
 */
export function parseMarketData({ priceData, tokenInfo, sellQuote = null, poolRateSol }) {
  const solUsd = num(priceData?.[SOL_MINT]?.usdPrice);
  const sold = num(sellQuote?.inAmount);
  const received = num(sellQuote?.outAmount);
  const marketRateSol = sold && received ? received / sold : null;
  const nav = num(poolRateSol);
  const pegSpreadPct = marketRateSol && nav ? ((marketRateSol / nav) - 1) * 100 : null;
  const pegSpreadBps = pegSpreadPct != null ? pegSpreadPct * 100 : null;
  const rkuSolUsd = marketRateSol && solUsd ? marketRateSol * solUsd : null;

  const s24 = tokenInfo?.stats24h || {};
  const buyVol = num(s24.buyVolume);
  const sellVol = num(s24.sellVolume);
  const volume24hUsd = buyVol != null || sellVol != null ? (buyVol ?? 0) + (sellVol ?? 0) : null;

  return {
    rkuSolUsd,
    solUsd,
    marketRateSol,
    poolRateSol: nav,
    pegSpreadPct,
    pegSpreadBps,
    quoteSize: marketRateSol ? sold / 1e9 : null,
    quoteRoute: sellQuote?.routePlan?.map((step) => step?.swapInfo?.label).filter(Boolean).join(' → ') || null,
    volume24hUsd,
    buyVolume24hUsd: buyVol,
    sellVolume24hUsd: sellVol,
    traders24h: num(s24.numTraders),
  };
}

export async function fetchMarketData(mint, poolRateSol) {
  const [priceRes, tokenRes, quoteRes] = await Promise.allSettled([
    fetchJson(`https://lite-api.jup.ag/price/v3?ids=${mint},${SOL_MINT}`),
    fetchJson(`https://lite-api.jup.ag/tokens/v2/search?query=${mint}`),
    fetchJson(`https://lite-api.jup.ag/swap/v1/quote?inputMint=${mint}&outputMint=${SOL_MINT}&amount=${QUOTE_SIZE * 1e9}&slippageBps=50`),
  ]);
  const priceData = priceRes.status === 'fulfilled' ? priceRes.value : null;
  const tokenList = tokenRes.status === 'fulfilled' && Array.isArray(tokenRes.value) ? tokenRes.value : [];
  const tokenInfo = tokenList.find((t) => t?.id === mint) || null;
  const sellQuote = quoteRes.status === 'fulfilled' ? quoteRes.value : null;
  if (!priceData && !tokenInfo && !sellQuote) throw new Error('Jupiter price/token/quote API failed');
  return parseMarketData({ priceData, tokenInfo, sellQuote, poolRateSol });
}

/**
 * Normalize Exponent Finance active/listed rkuSOL markets (fixed APY, PT/YT price, boost).
 */
export function parseExponentMarkets(markets, mint) {
  if (!Array.isArray(markets)) return [];
  return markets
    .filter((m) => m?.underlyingAsset?.mint === mint)
    .map((m) => ({
      vaultAddress: m.vaultAddress,
      ptMint: m.ptMint ?? null,
      ytMint: m.ytMint ?? null,
      syMint: m.syMint ?? null,
      status: m.marketStatus || 'unknown',
      startMs: num(m.startDateUnixTs) ? Number(m.startDateUnixTs) * 1000 : null,
      maturityMs: num(m.maturityDateUnixTs) ? Number(m.maturityDateUnixTs) * 1000 : null,
      impliedApyPct: num(m.impliedApy) != null ? Number(m.impliedApy) * 100 : null,
      underlyingApyPct: num(m.underlyingApy) != null ? Number(m.underlyingApy) * 100 : null,
      ptPrice: num(m.ptPriceInAsset),
      ytPrice: num(m.ytPriceInAsset),
      yieldExposure: num(m.yieldExposure),
      totalMarketSize: num(m.totalMarketSize),
      liquidityRkuSol: num(m.liquidity) != null ? Number(m.liquidity) / 1e9 : null,
      ytMultiplier: num(m.pointsBoost?.yt_multiplier),
      lpMultiplier: num(m.pointsBoost?.lp_multiplier),
    }))
    .sort((a, b) => (b.maturityMs ?? 0) - (a.maturityMs ?? 0));
}

export async function fetchExponentMarkets(mint) {
  const data = await fetchJson('https://api.exponent.finance/api/markets');
  const list = Array.isArray(data) ? data : (data?.data || data?.markets || []);
  return parseExponentMarkets(list, mint);
}

const KEEP_MS = 2 * 86_400_000;

/**
 * Fill gaps from the last run: a provider that failed keeps its previous figures (with the time they
 * were read, in `asOf`) for up to two days, instead of its card disappearing.
 */
export function mergeDefiMarket(next, previous, now = Date.now()) {
  const out = { ...next, asOf: {} };
  for (const key of ['jupiterLend', 'market', 'exponentMarkets']) {
    if (next[key] != null) { out.asOf[key] = next.fetchedAt; continue; }
    const readAt = previous?.asOf?.[key] ?? previous?.fetchedAt;
    const keep = previous?.[key] != null && now - Date.parse(readAt) < KEEP_MS;
    out[key] = keep ? previous[key] : null;
    if (keep) out.asOf[key] = readAt;
  }
  return out;
}

/**
 * Fetch all external DeFi + market context in parallel; any failed provider degrades to null.
 */
export async function fetchDefiMarketData({ mint, poolRateSol }) {
  const [jupLend, market, expMarkets] = await Promise.allSettled([
    fetchJupiterLendVault(mint),
    fetchMarketData(mint, poolRateSol),
    fetchExponentMarkets(mint),
  ]);
  return {
    fetchedAt: new Date().toISOString(),
    jupiterLend: jupLend.status === 'fulfilled' ? jupLend.value : null,
    market: market.status === 'fulfilled' ? market.value : null,
    exponentMarkets: expMarkets.status === 'fulfilled' ? expMarkets.value : null,
  };
}
