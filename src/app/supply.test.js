import { describe, expect, it } from 'vitest';
import { biggestDay, groupOf, groupSupply, slotCounts, supplySeries } from './supply.js';

const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

describe('supply groups', () => {
  it('puts every protocol in one group and keeps the total', () => {
    const groups = groupSupply({ wallets: 7, protocols: { 'Jupiter Lend': 80, Exponent: 6, Kamino: 3, Loopscale: 2, 'Squads multisig': 1, 'Some new protocol': 1 } });
    expect(groups).toEqual({ lend: 80, exponent: 6, kamino: 3, other: 4, wallets: 7 });
  });

  it('names the group of a holder row', () => {
    expect(groupOf({ isPda: true, pdaLabel: 'Exponent vault' })).toBe('exponent');
    expect(groupOf({ isPda: true, pdaLabel: 'Squads multisig' })).toBe('other');
    expect(groupOf({ isPda: false })).toBe('wallets');
  });

  it('fills exactly 100 slots', () => {
    expect(slotCounts({ lend: 148754.55, exponent: 11819, kamino: 4944, other: 1123, wallets: 7463 })).toEqual({ lend: 85, exponent: 7, kamino: 3, other: 1, wallets: 4 });
    for (const groups of [{ lend: 0, exponent: 0, kamino: 0, other: 0, wallets: 5 }, { lend: 996, exponent: 1, kamino: 1, other: 1, wallets: 1 }, { lend: 1, exponent: 1, kamino: 1, other: 1, wallets: 1 }, { lend: 93.4, exponent: 1.6, kamino: 1.7, other: 1.6, wallets: 1.7 }]) {
      expect(sum(slotCounts(groups))).toBe(100);
    }
  });

  it('finds the largest one-day gain', () => {
    const series = supplySeries([{ date: '2026-11-03', wallets: 1, protocols: { 'Jupiter Lend': 93862 } }, { date: '2026-11-02', wallets: 90000, protocols: {} }, { date: '2026-11-04', wallets: 1, protocols: { 'Jupiter Lend': 93939 } }]);
    expect(biggestDay(series, 'lend')).toEqual({ label: '2026-11-03', gain: 93862 });
  });
});
