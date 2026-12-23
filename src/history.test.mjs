import assert from 'node:assert/strict';
import test from 'node:test';
import { realisedApy, upsertDay } from './history.mjs';

test('a second run on the same day replaces what it read and keeps what it could not', () => {
  const history = upsertDay([{ date: '2026-12-22', tvlSol: 1 }], { date: '2026-12-23', tvlSol: 5, apy: 0.05 });
  const next = upsertDay(history, { date: '2026-12-23', tvlSol: 6, apy: null });
  assert.deepEqual(next, [{ date: '2026-12-22', tvlSol: 1 }, { date: '2026-12-23', tvlSol: 6, apy: 0.05 }]);
});

test('history is never cut', () => {
  let history = [];
  for (let i = 0; i < 400; i++) history = upsertDay(history, { date: new Date(Date.UTC(2026, 7, 19 + i)).toISOString().slice(0, 10), supply: i });
  assert.equal(history.length, 400);
  assert.equal(history[0].date, '2026-08-19');
});

test('realisedApy compounds the growth of the rate over the period', () => {
  const history = Array.from({ length: 41 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), rate: 1.02 * 1.05 ** (i / 365) }));
  assert.ok(Math.abs(realisedApy(history, 30) - 5) < 1e-9);
  assert.equal(realisedApy(history.slice(-10), 30), null);
  assert.equal(realisedApy([], 30), null);
});
