import assert from 'node:assert/strict';
import test from 'node:test';
import { parseExponentMarkets, parseJupiterLendVault, parseMarketData } from './defi_market.mjs';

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

test('parseMarketData computes implied DEX rate and peg spread vs pool NAV', () => {
  const mint = 'rkubjTrZYioRSeXwDnhwGQzvW3qkcin72JSxUt3WMVp';
  const parsed = parseMarketData({
    mint,
    poolRateSol: 1.03,
    priceData: {
      [mint]: { usdPrice: 58.6276, priceChange24h: 2.5, liquidity: 10_000_000 },
      So11111111111111111111111111111111111111112: { usdPrice: 57.0 },
    },
    tokenInfo: {
      stats24h: { buyVolume: 12000, sellVolume: 8000, numTraders: 14 },
    },
  });
  assert.ok(Math.abs(parsed.marketRateSol - 58.6276 / 57) < 1e-6);
  const expectedSpread = ((58.6276 / 57) / 1.03 - 1) * 100;
  assert.ok(Math.abs(parsed.pegSpreadPct - expectedSpread) < 1e-6);
  assert.ok(Math.abs(parsed.pegSpreadBps - expectedSpread * 100) < 1e-4);
  assert.equal(parsed.volume24hUsd, 20000);
  assert.equal(parsed.traders24h, 14);
});

test('parseExponentMarkets extracts rkuSOL markets and boost multipliers', () => {
  const mint = 'rkubjTrZYioRSeXwDnhwGQzvW3qkcin72JSxUt3WMVp';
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
