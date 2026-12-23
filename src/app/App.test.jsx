import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { loadDashboardSnapshot } from './data.js';

vi.mock('./data.js', async () => {
  const actual = await vi.importActual('./data.js');
  return {
    ...actual,
    loadDashboardSnapshot: vi.fn(),
  };
});

const snapshot = {
  ts: '2026-08-19T10:20:11.921Z',
  mint: 'rkubjTrZYioRSeXwDnhwGQzvW3qkcin72JSxUt3WMVp',
  stats: {
    supply: 182704.920919962,
    totalOwners: 999,
    realWallets: 833,
    officialHolders: 1001,
    top10Share: 97.53548052322107,
    apyPct: '5.40',
    totalPoints: 5571138.815503969,
    dailyPoints: 89098.31577895109,
    launchDate: '2026-05-11T21:00:00.000Z',
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('dashboard shell', () => {
  beforeEach(() => {
    loadDashboardSnapshot.mockResolvedValue(snapshot);
  });

  it('renders a semantic loading main while the snapshot is pending', () => {
    loadDashboardSnapshot.mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText(/loading dashboard snapshot/i)).toBeInTheDocument();
  });

  it('renders the white dashboard shell and primary metric hierarchy on success', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Who holds rkuSOL.' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('app-main');
    expect(document.querySelector('.app-shell')).toHaveClass('app-shell--white');
    expect(screen.getAllByText('Supply').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Holders').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Real wallets').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Total estimated points').length).toBeGreaterThan(0);
    const [xLink] = screen.getAllByRole('link', { name: /raiku on x/i });
    expect(xLink).toHaveAttribute('href', 'https://x.com/raikucom');
    const websiteLink = screen.getByRole('link', { name: /raiku website/i });
    expect(websiteLink).toHaveAttribute('href', 'https://raiku.com/stake');
    expect(screen.getByText(/^Data as of Aug 19, 10:20 UTC/)).toHaveTextContent('update is late');
    expect(screen.queryByText(/every 3 hours/i)).not.toBeInTheDocument();
  });

  it('preserves a numeric zero APY in the secondary metrics', async () => {
    loadDashboardSnapshot.mockResolvedValue({ ...snapshot, stats: { ...snapshot.stats, apyPct: 0 } });
    render(<App />);
    await screen.findByRole('heading', { name: 'Who holds rkuSOL.' });
    expect(screen.getAllByText('0.00%').length).toBeGreaterThan(0);
  });

  it('skips days without a reading instead of showing a fall to zero', async () => {
    const history = [{ date: '2026-12-21', tvlSol: 179269 }, { date: '2026-12-22', tvlSol: 179325 }, { date: '2026-12-23', supply: 174103 }];
    loadDashboardSnapshot.mockResolvedValue({ ...snapshot, history, stats: { ...snapshot.stats, tvlSol: null } });
    render(<App />);
    await screen.findByRole('heading', { name: 'Who holds rkuSOL.' });
    expect(screen.getByText('56')).toBeInTheDocument();
    expect(screen.queryByText('179,325')).not.toBeInTheDocument();
  });

  it('keeps YT points out of the total and shows them apart', async () => {
    const yt = { points: 1000000, stakedNow: 100, pointsPerYtDay: 3, maturityMs: Date.parse('2026-10-31T10:00:00Z'), transactions: 10, holders: [] };
    loadDashboardSnapshot.mockResolvedValue({ ...snapshot, yt });
    render(<App />);
    await screen.findByRole('heading', { name: 'Who holds rkuSOL.' });
    expect(screen.getAllByText('5,571,139').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+89,098 a day').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1,000,000').length).toBeGreaterThan(0);
    expect(screen.queryByText('6,571,139')).not.toBeInTheDocument();
  });

  it('shows a recoverable error state when the snapshot cannot load', async () => {
    loadDashboardSnapshot.mockRejectedValue(new Error('network unavailable'));

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/couldn't load the dashboard snapshot/i);
    expect(alert).toHaveTextContent(/network unavailable/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('starts loading again when the recoverable error action is pressed', async () => {
    loadDashboardSnapshot.mockRejectedValueOnce(new Error('temporary outage'));

    render(<App />);
    await screen.findByRole('alert');

    loadDashboardSnapshot.mockResolvedValueOnce(snapshot);
    screen.getByRole('button', { name: /try again/i }).click();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Who holds rkuSOL.' })).toBeInTheDocument();
    });
    expect(loadDashboardSnapshot).toHaveBeenCalledTimes(2);
  });
});
