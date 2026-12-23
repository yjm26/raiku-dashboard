import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeDefiMarket, parseExponentMarkets, parseJupiterLendVault, parseMarketData } from './defi_market.mjs';

test('parseJupiterLendVault decodes collateral, debt, LTV and risk params accurately', () => {
  const vault = {
    id: 107,
    address: '834oiRTTqe1F8ixU6mtumeWhuLKwCoD9n7EAjhnzms7L',
    supplyToken: { uiSymbol: 'rkuSOL', decimals: 9, price: '58.5' },
    borrowToken: { uiSymbol: 'USDC', decimals: 6, price: '1.0' },
    totalSupply: '130000000000000',
    totalBorrow: '3900000000000',
    borrowRate: '418',
    supplyRate: '0',
    collateralFactor: '750',
    liquidationThreshold: '800',
    liquidationPenalty: '500',
    totalPositions: 16,
    borrowLimit: '7800000000000',
    borrowable: '3900000000000',
  };
  const parsed = parseJupiterLendVault(vault);
  assert.equal(parsed.id, 107);
  assert.equal(parsed.collateralAmount, 130_000);
  assert.equal(parsed.borrowAmount, 3_900_000);
  assert.equal(parsed.collateralUsd, 7_605_000);
  assert.ok(Math.abs(parsed.ltvPct - (3_900_000 / 7_605_000) * 100) < 1e-6);
  assert.equal(parsed.borrowAprPct, 4.18);
  assert.equal(parsed.collateralFactorPct, 75);
  assert.equal(parsed.liquidationThresholdPct, 80);
  assert.equal(parsed.liquidationPenaltyPct, 5);
  assert.equal(parsed.totalPositions, 16);
  assert.equal(parsed.borrowLimitUtilPct, 50);
});

const SOL = 'So11111111111111111111111111111111111111112';
const mint = 'rkubjTrZYioRSeXwDnhwGQzvW3qkcin72JSxUt3WMVp';

test('parseMarketData takes the rate from the sell quote, not from the two USD prices', () => {
  // As read on 23 Dec 2026: Jupiter's rkuSOL price was hours old, so the ratio said +109 bps.
  const parsed = parseMarketData({
    poolRateSol: 1.030302919824842,
    priceData: { [mint]: { usdPrice: 61.15462759373085 }, [SOL]: { usdPrice: 58.71361513775872 } },
    sellQuote: { inAmount: '10000000000', outAmount: '10281404170', routePlan: [{ swapInfo: { label: 'Sanctum Infinity' } }] },
    tokenInfo: { stats24h: { buyVolume: 12000, sellVolume: 8000, numTraders: 14 } },
  });
  assert.equal(Math.round(parsed.pegSpreadBps), -21);
  assert.equal(parsed.marketRateSol, 1.028140417);
  assert.ok(Math.abs(parsed.rkuSolUsd - 1.028140417 * 58.71361513775872) < 1e-9);
  assert.equal(parsed.quoteSize, 10);
  assert.equal(parsed.quoteRoute, 'Sanctum Infinity');
  assert.equal(parsed.volume24hUsd, 20000);
  assert.equal(parsed.traders24h, 14);
});

test('parseMarketData shows no spread without a quote', () => {
  const parsed = parseMarketData({ poolRateSol: 1.03, priceData: { [mint]: { usdPrice: 61 }, [SOL]: { usdPrice: 58 } }, tokenInfo: null });
  assert.equal(parsed.pegSpreadBps, null);
  assert.equal(parsed.marketRateSol, null);
});

test('mergeDefiMarket keeps a failed provider for two days, then drops it', () => {
  const now = Date.parse('2026-12-23T18:00:00Z');
  const next = { fetchedAt: '2026-12-23T18:00:00Z', jupiterLend: null, market: { solUsd: 59 }, exponentMarkets: [] };
  const recent = mergeDefiMarket(next, { fetchedAt: '2026-12-23T09:00:00Z', jupiterLend: { id: 107 }, market: { solUsd: 1 } }, now);
  assert.deepEqual(recent.jupiterLend, { id: 107 });
  assert.equal(recent.asOf.jupiterLend, '2026-12-23T09:00:00Z');
  assert.equal(recent.market.solUsd, 59);
  // The age counts from when it was read, not from the last run that carried it along.
  const old = mergeDefiMarket(next, { fetchedAt: '2026-12-23T09:00:00Z', jupiterLend: { id: 107 }, asOf: { jupiterLend: '2026-12-20T09:00:00Z' } }, now);
  assert.equal(old.jupiterLend, null);
});

test('parseExponentMarkets extracts rkuSOL markets and boost multipliers', () => {
  const res = parseExponentMarkets([
    { underlyingAsset: { mint: 'other' } },
    {
      vaultAddress: 'ALknfAXDkdbif7DaiRZnnzCBpwuSHW44i7AsbNL7qmj8',
      underlyingAsset: { mint },
      ptMint: 'pt1',
      ytMint: 'yt1',
      marketStatus: 'active',
      startDateUnixTs: 1791280800,
      maturityDateUnixTs: 1799920800,
      impliedApy: 0.0602,
      underlyingApy: 0.0491,
      ptPriceInAsset: 0.9955,
      ytPriceInAsset: 0.0045,
      yieldExposure: 224.2,
      totalMarketSize: 9474.5,
      liquidity: 3282_000_000_000,
      pointsBoost: { yt_multiplier: 3, lp_multiplier: 2 },
    },
  ], mint);
  assert.equal(res.length, 1);
  assert.equal(res[0].status, 'active');
  assert.ok(Math.abs(res[0].impliedApyPct - 6.02) < 1e-6);
  assert.equal(res[0].liquidityRkuSol, 3282);
  assert.equal(res[0].ytMultiplier, 3);
  assert.equal(res[0].lpMultiplier, 2);
});
