import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import GrowthCharts from './GrowthCharts.jsx';
import DataSection from './DataSection.jsx';

const snapshot = { dailyTimeline: [{ label: 'Jan 1', points: 10 }], holderTimeline: [{ label: 'Jan 1', holders: 2 }] };
const rows = [{ owner: 'wallet-one', amount: 10, sharePct: 5, daysHeld: 2, score: 20, isPda: false }];

describe('analytics sections', () => {
  it('renders the growth charts', () => { render(<GrowthCharts snapshot={snapshot} />); expect(screen.getByText('Points earned')).toBeInTheDocument(); expect(screen.getByText('Wallets holding')).toBeInTheDocument(); });
  it('switches between holder and points tables', async () => { render(<DataSection rows={rows} />); expect(screen.getByText('All holders')).toHaveAttribute('aria-selected', 'true'); fireEvent.click(screen.getByText('Points leaderboard')); await waitFor(() => expect(screen.getByText('Points leaderboard')).toHaveAttribute('aria-selected', 'true')); expect(screen.getByText('Estimated points')).toBeInTheDocument(); });
});
