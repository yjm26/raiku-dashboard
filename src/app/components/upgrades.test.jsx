import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ApyHistory from './ApyHistory.jsx';
import DataSection from './DataSection.jsx';
import DefiOverviewCard from './DefiOverviewCard.jsx';
import WalletSearch from './lookup-testkit.jsx';

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
});

describe('DefiOverviewCard', () => {
  it('renders protocol breakdown, Jupiter Lend vault, Exponent market and DEX peg', () => {
    const snapshot = {
      stats: { realWallets: 1021 },
      defi: {
        defiShare: 95.6,
        walletShare: 4.4,
        defiSupply: 166500,
        walletSupply: 7600,
        protocols: [
          { name: 'Jupiter Lend', amount: 130975, sharePct: 75.2, accounts: 1, topAddress: '7s1da8D' },
          { name: 'Exponent', amount: 23405, sharePct: 13.4, accounts: 4, topAddress: '61Dz6D' },
        ],
        jupiterLend: {
          id: 107,
          address: '834oiRTT',
          collateralSymbol: 'rkuSOL',
          borrowSymbol: 'USDC',
          collateralAmount: 130975,
          collateralUsd: 7660000,
          borrowAmount: 3957391,
          borrowUsd: 3957391,
          ltvPct: 51.7,
          borrowAprPct: 4.18,
          collateralFactorPct: 75,
          liquidationThresholdPct: 80,
          liquidationPenaltyPct: 5,
          totalPositions: 16,
          borrowLimitAmount: 8564812,
          borrowableAmount: 4607420,
          borrowLimitUtilPct: 46.2,
        },
        exponentMarkets: [{
          vaultAddress: 'ALknfAX',
          status: 'active',
          maturityMs: Date.parse('2027-01-14T10:00:00Z'),
          impliedApyPct: 6.02,
          underlyingApyPct: 4.91,
          ptPrice: 0.9955,
          ytPrice: 0.0045,
          yieldExposure: 224,
          totalMarketSize: 9474.5,
          liquidityRkuSol: 3282,
          ytMultiplier: 3,
          lpMultiplier: 2,
        }],
        market: {
          rkuSolUsd: 58.49,
          solUsd: 56.91,
          marketRateSol: 1.0278,
          poolRateSol: 1.0292,
          pegSpreadPct: -0.14,
          pegSpreadBps: -14,
          priceChange24hPct: 2.92,
          volume24hUsd: 24500,
          traders24h: 12,
        },
      },
    };
    render(<DefiOverviewCard snapshot={snapshot} />);
    // Without a yield or a rate there is nothing to compare, so only the markets show.
    expect(screen.getByRole('heading', { name: 'Markets for rkuSOL.' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Your rkuSOL')).not.toBeInTheDocument();
    expect(screen.getByText('Jupiter Lend · rkuSOL/USDC')).toBeInTheDocument();
    expect(screen.getByText('51.7%')).toBeInTheDocument();
    expect(screen.getByText('Exponent · Jan 14, 2027')).toBeInTheDocument();
    expect(screen.getByText('0.9955 SOL')).toBeInTheDocument();
    expect(screen.getByText('$58.49 · 1.0278 SOL')).toBeInTheDocument();
    expect(screen.getByText('−0.14%')).toBeInTheDocument();
  });
});

describe('WalletSearch enhancements', () => {
  const rows = [
    { owner: 'AliceWallet111', amount: 100, daysHeld: 50, score: 5000, isPda: false },
    { owner: 'BobWallet222', amount: 20, daysHeld: 10, score: 200, isPda: false },
  ];
  const allRows = [
    ...rows,
    { owner: '7s1da8DduuBFqGra5bJBjpnvL5E9mGzCuMk1Qkh4or2Z', amount: 130975, sharePct: 75.19, isPda: true, pdaLabel: 'Jupiter Lend (rkuSOL/USDC)' },
  ];

  it('shows percentile, USD value and copy share link for personal wallets', () => {
    render(<WalletSearch rows={rows} allRows={allRows} includesFormer solPriceUsd={60} rateSolPerRkuSol={1.03} />);
    fireEvent.change(screen.getByLabelText('Wallet address'), { target: { value: 'AliceWallet111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up wallet' }));
    const status = screen.getByRole('status');
    expect(within(status).getByText('#1')).toBeInTheDocument();
    expect(within(status).getByText('Top 50%')).toBeInTheDocument();
    expect(within(status).getByText(/≈ \$6\.18K/)).toBeInTheDocument();
    expect(within(status).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('identifies protocol/PDA accounts by address or name', () => {
    render(<WalletSearch rows={rows} allRows={allRows} includesFormer />);
    fireEvent.change(screen.getByLabelText('Wallet address'), { target: { value: 'jupiter' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up wallet' }));
    const status = screen.getByRole('status');
    expect(within(status).getByText('Protocol / Program')).toBeInTheDocument();
    expect(within(status).getByText('Jupiter Lend (rkuSOL/USDC)')).toBeInTheDocument();
    expect(within(status).getByText('75.19%')).toBeInTheDocument();
  });
});

describe('Multi-market YT & multi-metric history', () => {
  it('switches between Exponent maturities in the YT tab', () => {
    const yt = {
      pointsPerYtDay: 3,
      maturityMs: Date.parse('2027-01-14T10:00:00Z'),
      matured: false,
      holders: [
        { owner: 'AllWlt', yt: 50, points: 300, firstMs: Date.parse('2026-10-10T00:00:00Z') },
      ],
      markets: [
        { id: 'jan27', label: 'Jan 2027', matured: false, maturityMs: Date.parse('2027-01-14T10:00:00Z'), holders: [{ owner: 'JanWallet', yt: 50, points: 150, firstMs: Date.parse('2026-10-10T00:00:00Z') }] },
        { id: 'oct26', label: 'Oct 2026', matured: true, maturityMs: Date.parse('2026-10-31T10:00:00Z'), holders: [{ owner: 'OctWallet', yt: 10, points: 150, firstMs: Date.parse('2026-06-01T00:00:00Z') }] },
      ],
    };
    render(<DataSection rows={[]} allRows={[]} yt={yt} />);
    fireEvent.click(screen.getByRole('tab', { name: 'YT on Exponent' }));
    expect(screen.getByText('AllWlt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Jan 2027/i }));
    expect(screen.getByText('JanWallet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Oct 2026/i }));
    expect(screen.getByText('OctWallet')).toBeInTheDocument();
  });

  it('switches between APY, TVL, Supply and Rate in historical trends', () => {
    const history = [
      { date: '2026-12-01', apy: 0.048, tvlSol: 175000, supply: 170000, rate: 1.028 },
      { date: '2026-12-02', apy: 0.050, tvlSol: 179000, supply: 174000, rate: 1.029 },
    ];
    render(<ApyHistory history={history} />);
    expect(screen.getByText('5.00%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'TVL (SOL)' }));
    expect(screen.getByText('179,000 SOL')).toBeInTheDocument();
    expect(screen.getByText('+4,000 SOL')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Rate' }));
    expect(screen.getByText('1.0290 SOL')).toBeInTheDocument();
  });
});
