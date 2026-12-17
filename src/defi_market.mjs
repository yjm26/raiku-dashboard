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

/**
 * Compute market price vs stake pool NAV peg spread and 24h DEX stats.
 */
export function parseMarketData({ priceData, tokenInfo, mint, poolRateSol }) {
  const rku = priceData?.[mint];
  const sol = priceData?.[SOL_MINT];
  const rkuSolUsd = num(rku?.usdPrice ?? tokenInfo?.usdPrice);
  const solUsd = num(sol?.usdPrice);
  const marketRateSol = rkuSolUsd && solUsd ? rkuSolUsd / solUsd : null;
  const nav = num(poolRateSol);
  const pegSpreadPct = marketRateSol && nav ? ((marketRateSol / nav) - 1) * 100 : null;
  const pegSpreadBps = pegSpreadPct != null ? pegSpreadPct * 100 : null;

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
    priceChange24hPct: num(rku?.priceChange24h ?? s24.priceChange),
    volume24hUsd,
    buyVolume24hUsd: buyVol,
    sellVolume24hUsd: sellVol,
    traders24h: num(s24.numTraders),
    liquidityUsd: num(rku?.liquidity ?? tokenInfo?.liquidity),
  };
}

export async function fetchMarketData(mint, poolRateSol) {
  const [priceRes, tokenRes] = await Promise.allSettled([
    fetchJson(`https://lite-api.jup.ag/price/v3?ids=${mint},${SOL_MINT}`),
    fetchJson(`https://lite-api.jup.ag/tokens/v2/search?query=${mint}`),
  ]);
  const priceData = priceRes.status === 'fulfilled' ? priceRes.value : null;
  const tokenList = tokenRes.status === 'fulfilled' && Array.isArray(tokenRes.value) ? tokenRes.value : [];
  const tokenInfo = tokenList.find((t) => t?.id === mint) || null;
  if (!priceData && !tokenInfo) throw new Error('Jupiter price/token API failed');
  return parseMarketData({ priceData, tokenInfo, mint, poolRateSol });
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
    exponentMarkets: expMarkets.status === 'fulfilled' ? expMarkets.value : [],
  };
}
