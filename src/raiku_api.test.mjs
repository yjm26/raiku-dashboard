import assert from 'node:assert/strict';
import test from 'node:test';
import { exchangeRate, resolvePoolStats } from './raiku_api.mjs';

test('exchangeRate prefers the pool rate over TVL ÷ supply', () => {
  assert.equal(exchangeRate({ solValueLamports: 1018183030, tvlLamports: 200e9 }, 100), 1.01818303);
});

test('exchangeRate falls back to TVL ÷ supply, then null', () => {
  assert.equal(exchangeRate({ tvlLamports: 202e9 }, 200), 1.01);
  assert.equal(exchangeRate({}, 200), null);
  assert.equal(exchangeRate({ tvlLamports: 202e9 }, 0), null);
});

const pool = { tvlLamports: 179_346e9, rate: 1.03 };
const previous = { tvlLamports: 179_000e9, solValueLamports: 1.029e9, latestApy: 0.05, avgApy: 0.049, officialHolders: 1050, launchDate: '2026-05-11' };

test('pool figures come from the chain first, then the Raiku API', () => {
  const api = { tvlLamports: 1, solValueLamports: 1, latestApy: 0.0538, avgApy: 0.0505, officialHolders: 1049 };
  const stats = resolvePoolStats({ api, pool, previous });
  assert.equal(stats.tvlLamports, 179_346e9);
  assert.equal(stats.solValueLamports, 1.03e9);
  assert.equal(stats.latestApy, 0.0538);
  assert.deepEqual(stats.stale, []);
  assert.equal(resolvePoolStats({ api: { ...api, tvlLamports: 5 } }).tvlLamports, 5);
});

test('with the Raiku API down, TVL and rate still read, and APY keeps its last value', () => {
  const stats = resolvePoolStats({ api: {}, pool, previous });
  assert.equal(stats.tvlLamports, 179_346e9);
  assert.equal(stats.latestApy, 0.05);
  assert.equal(stats.officialHolders, 1050);
  assert.equal(stats.launchDate, '2026-05-11');
  assert.deepEqual(stats.stale, ['latestApy', 'avgApy', 'officialHolders']);
});

test('with every source down nothing turns into zero', () => {
  assert.equal(resolvePoolStats({ api: {}, pool: null, previous }).tvlLamports, 179_000e9);
  assert.equal(resolvePoolStats({}).tvlLamports, null);
});
