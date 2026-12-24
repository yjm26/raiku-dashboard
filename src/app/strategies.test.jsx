import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import DefiOverviewCard from './components/DefiOverviewCard.jsx';
import { compareUses, earlier, growth, liquidation, pointsPrice, protocolChange, sellOrUnstake, ytBreakEven, ytPriceParts } from './strategies.js';

afterEach(cleanup);

const at = '2026-12-24T10:00:00.000Z';
const DAY = 86_400_000;
const market = { vaultAddress: 'V', status: 'active', maturityMs: Date.parse(at) + 73 * DAY, impliedApyPct: 10.25, ptPrice: 0.98, ytPrice: 0.02, ytMultiplier: 3, liquidityRkuSol: 2000 };
const base = {
  ts: at,
  stats: { rateSolPerRkuSol: 1.25, apy30dPct: 5, apyPct: '9.99', solPriceUsd: 60 },
  yt: { pointsPerYtDay: 3 },
  stakePool: { fees: { stakeWithdrawalPct: 0.1 } },
  defi: {
    asOf: { exponentMarkets: at },
    protocols: [{ name: 'Jupiter Lend', sharePct: 85 }],
    exponentMarkets: [market],
    jupiterLend: { id: 1, collateralSymbol: 'rkuSOL', borrowSymbol: 'USDC', ltvPct: 60, liquidationThresholdPct: 80, borrowAprPct: 4 },
    market: { solUsd: 50, rkuSolUsd: 62, marketRateSol: 1.24, poolRateSol: 1.25, quoteSize: 10, pegSpreadBps: -80 },
  },
};
const use = (plan, key) => plan.uses.find((u) => u.key === key);
const with_ = (defi, rest = {}) => ({ ...base, ...rest, defi: { ...base.defi, ...defi } });

describe('comparing uses of rkuSOL', () => {
  it('works out each use over the same days, for the same amount', () => {
    const plan = compareUses(base, '80'); // 80 rkuSOL is 100 SOL; 73 days is a fifth of a year
    const earned = 100 * (1.05 ** 0.2 - 1);
    expect(plan.days).toBeCloseTo(73, 9);
    expect(use(plan, 'hold')).toMatchObject({ points: 80 * 73 });
    expect(use(plan, 'hold').net).toBeCloseTo(earned, 9);
    expect(use(plan, 'pt').net).toBeCloseTo(100 / 0.98 - 100, 9);
    expect(use(plan, 'pt').points).toBe(0);
    expect(use(plan, 'yt').net).toBeCloseTo(2 * earned - 2, 9);
    expect(use(plan, 'yt').ytPoints).toBeCloseTo(100 * 3 * 73, 6);
    expect(use(plan, 'lend').net).toBeCloseTo(earned - 100 * 0.6 * 0.04 * 0.2, 9);
    expect(use(plan, 'lend').loanUsd).toBeCloseTo(3000, 9);
    expect(use(plan, 'lend').liquidation.solUsd).toBeCloseTo(37.5, 9);
    expect(plan.best).toBe('pt');
  });

  it('PT and YT on the same amount add up to holding', () => {
    // ptPrice + ytPrice = 1, so selling the yield and buying it back leaves the variable yield.
    const plan = compareUses(base, 80);
    const pt = 100 * (1 - 0.98); // the discount, before it is reinvested in more PT
    const yt = use(plan, 'yt').net - use(plan, 'hold').net;
    expect(pt + yt).toBeCloseTo(use(plan, 'hold').net, 9);
  });

  it('leaves out what it cannot read, and refuses an amount that is not one', () => {
    expect(compareUses(with_({ exponentMarkets: [] }), 10)).toMatchObject({ days: 30, market: null, best: 'hold' });
    expect(compareUses(with_({ exponentMarkets: [{ ...market, maturityMs: Date.parse(at) - DAY }] }), 10).market).toBeNull();
    expect(compareUses(with_({ jupiterLend: null }), 10).uses.map((u) => u.key)).toEqual(['hold', 'pt', 'yt']);
    for (const bad of ['', '0', '-5', 'abc', null]) expect(compareUses(base, bad)).toBeNull();
    expect(compareUses({ ...base, stats: {} }, 10)).toBeNull();
  });
});

describe('single readings', () => {
  it('liquidation, break-even and the price of points', () => {
    expect(liquidation({ ltvPct: 60, liquidationThresholdPct: 80 }, 50)).toEqual({ solUsd: 37.5, dropPct: 25 });
    expect(liquidation({ ltvPct: 85, liquidationThresholdPct: 80 }, 50)).toBeNull();
    expect(growth(ytBreakEven(base), 73)).toBeCloseTo(0.02, 9);
    expect(pointsPrice(base)).toBeCloseTo((0.02 - (1.05 ** 0.2 - 1)) / 219 * 1000 * 50, 9);
  });

  it('selling against unstaking counts the pool fee', () => {
    const trade = sellOrUnstake(base);
    expect(trade.unstake).toBeCloseTo(12.4875, 9);
    expect(trade.pct).toBeCloseTo((1.24 / 1.24875 - 1) * 100, 9);
    expect(sellOrUnstake({ ...base, stakePool: null })).toBeNull();
  });

  it('looks back by days, not by rows', () => {
    const rows = [{ date: '2026-12-01', a: 1 }, { date: '2026-12-17', a: 2 }, { date: '2026-12-18', a: null }, { date: '2026-12-24', a: 3 }];
    expect(earlier(rows, 'a')).toEqual({ date: '2026-12-17', value: 2 });
    expect(earlier(rows, 'a', 14)).toBeNull(); // the closest earlier row is 9 days further back
    expect(earlier(rows.slice(-1), 'a')).toBeNull();
    const supply = [{ date: '2026-09-01', protocols: { X: 9 } }, { date: '2026-09-25', protocols: {} }, { date: '2026-12-24', protocols: { X: 5 } }];
    expect(protocolChange(supply, 'X')).toEqual({ days: 90, from: 0, to: 5, change: 5 });
  });
});

describe('the markets section', () => {
  it('leads with the comparison and follows the amount typed in', () => {
    render(<DefiOverviewCard snapshot={base} />);
    expect(screen.getByRole('heading', { name: 'What 100 rkuSOL can do.' })).toBeInTheDocument();
    expect(screen.getByText(/locking the yield with PT adds the most SOL: 2\.55, against 1\.23 for holding\. It gives up about 7,300 points\./)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your rkuSOL'), { target: { value: '1000' } });
    expect(screen.getByRole('heading', { name: 'What 1,000 rkuSOL can do.' })).toBeInTheDocument();
    expect(screen.getByText(/a trade this size would get a worse price/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your rkuSOL'), { target: { value: '' } });
    expect(screen.getByText(/Enter an amount above 0\./)).toBeInTheDocument();
  });

  it('says so when a loan costs more than the stake earns, and shows the loss', () => {
    render(<DefiOverviewCard snapshot={with_({ jupiterLend: { ...base.defi.jupiterLend, borrowAprPct: 20 } })} />);
    expect(screen.getByText('A USDC loan costs more than the stake earns.')).toBeInTheDocument();
    const row = screen.getByText('Borrow against it').closest('[role=row]');
    expect(within(row).getByText('−1.77')).toBeInTheDocument();
    expect(within(row).getByText('?')).toBeInTheDocument();
  });

  it('fills in solid the better one of each pair', () => {
    const { container } = render(<DefiOverviewCard snapshot={base} />);
    const solid = [...container.querySelectorAll('figure li')].filter((li) => li.querySelector('.blocks .fill-lend')).map((li) => li.querySelector('span span').textContent);
    // Selling costs 0.8% here and unstaking 0.1%.
    expect(solid).toEqual(['Stake earns', 'Locked with PT', 'Unstake, SOL when the epoch ends']);
    expect(screen.getByText('Sell and get SOL right away, or unstake for less and wait.')).toBeInTheDocument();
    // 10 rkuSOL is worth 12.5 SOL; it sells for 12.4 and unstakes for 12.4875, at $50 a SOL.
    expect(screen.getByText('Cost to cash out 10 rkuSOL')).toBeInTheDocument();
    expect(screen.getByText('$5.00')).toBeInTheDocument();
    expect(screen.getByText(/^\$0\.6[23]$/)).toBeInTheDocument(); // 0.625, which may round either way
  });

  it('splits the price of a YT into its yield and its points', () => {
    const parts = ytPriceParts(base);
    expect(parts.yield + parts.points).toBeCloseTo(0.02, 12);
    expect(parts.yield).toBeCloseTo(1.05 ** 0.2 - 1, 12);
    // A YT that costs less than its yield has nothing in its price for points.
    expect(ytPriceParts(with_({ exponentMarkets: [{ ...market, ytPrice: 0.005 }] })).points).toBe(0);
  });

  it('works on a snapshot without market history or fees', () => {
    render(<DefiOverviewCard snapshot={{ ...base, stakePool: null, marketHistory: undefined }} />);
    expect(screen.queryByText(/ was$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Cost to cash out/)).not.toBeInTheDocument();
    expect(screen.getByText('−0.80%')).toBeInTheDocument();
  });
});
