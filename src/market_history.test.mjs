import assert from 'node:assert/strict';
import test from 'node:test';
import { marketDay } from './market_history.mjs';

const at = '2026-12-24T10:52:58.049Z';
const defi = {
  fetchedAt: at,
  asOf: { jupiterLend: at, market: at, exponentMarkets: at },
  jupiterLend: { borrowAprPct: 4.93, ltvPct: 57.8 },
  market: { pegSpreadBps: -16, quoteSize: 10 },
  exponentMarkets: [
    { status: 'active', maturityMs: Date.parse('2027-04-14'), impliedApyPct: 7 },
    { status: 'active', maturityMs: Date.parse('2027-01-14'), impliedApyPct: 6.6 },
    { status: 'matured', maturityMs: Date.parse('2026-10-31'), impliedApyPct: 5 },
  ],
};

test('keeps the nearest live Exponent market and the day\'s rates', () => {
  assert.deepEqual(marketDay('2026-12-24', defi), { date: '2026-12-24', borrowAprPct: 4.93, ltvPct: 57.8, fixedApyPct: 6.6, maturityMs: Date.parse('2027-01-14'), spreadBps: -16 });
});

test('leaves out figures carried over from an earlier run, and a spread without a quote', () => {
  const row = marketDay('2026-12-24', { ...defi, asOf: { ...defi.asOf, jupiterLend: '2026-12-23T18:22:22.000Z' }, market: { pegSpreadBps: 169 } });
  assert.equal(row.borrowAprPct, null);
  assert.equal(row.spreadBps, null);
  assert.equal(row.fixedApyPct, 6.6);
});

test('records nothing on a day when every source failed', () => {
  assert.equal(marketDay('2026-12-24', { fetchedAt: at, asOf: {}, jupiterLend: null, market: null, exponentMarkets: null }), null);
  assert.equal(marketDay('2026-12-24', null), null);
});
