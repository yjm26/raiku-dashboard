import { describe, expect, it } from 'vitest';
import { cardFacts, topPercent } from './rank-card.js';

const wallet = { owner: 'GHr1ynv3EFehCUzjYWmrBnL44aJfsmyFRbbRVGkZBPWF', rank: 27, score: 8506.98, amount: 194.98, daysHeld: 189.1 };

describe('rank card', () => {
  it('states rank, share, points, balance and date', () => {
    expect(cardFacts(wallet, 2348, '2026-12-23T18:22:22Z')).toEqual({
      rank: '#27', of: 'Top 1.1% of 2,348 wallets', slot: 1,
      figures: [['Estimated points', '8,507'], ['Balance', '194.98 rkuSOL'], ['Days held', '189']],
      address: 'GHr1…BPWF', date: 'Dec 23, 2026',
    });
  });

  it('shows the deposit for a wallet that lends', () => {
    expect(cardFacts({ ...wallet, rank: 1, amount: 0, lent: 148016.7 }, 2348).figures[1]).toEqual(['In Jupiter Lend', '148,017 rkuSOL']);
  });

  it('keeps the slot and the percentage in range at both ends', () => {
    expect(topPercent(1, 2348)).toBe('0.1');
    expect(cardFacts({ ...wallet, rank: 1 }, 2348).slot).toBe(0);
    expect(cardFacts({ ...wallet, rank: 2348 }, 2348)).toMatchObject({ slot: 99, of: 'Top 100% of 2,348 wallets' });
  });
});
