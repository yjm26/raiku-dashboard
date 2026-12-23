import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSnapshot } from './build_snapshot.mjs';
import { applyTransactions, closeDaysUntil, createLedger } from './ledger.mjs';

test('buildSnapshot calculates wallet scores and first-seen coverage', () => {
  const snapshot = buildSnapshot({
    holdersData: {
      fetchedAt: '2026-01-04T00:00:00.000Z',
      mint: 'fixture-mint',
      supplyUi: 160,
      stats: {
        officialHolders: 3,
        latestApy: 0.05,
        launchDate: '2026-01-01T00:00:00.000Z',
      },
      holders: [
        { owner: 'wallet-one', amountUi: 100, share: 100 / 160, isPda: false },
        { owner: 'wallet-two', amountUi: 10, share: 10 / 160, isPda: false },
        { owner: 'pda-one', amountUi: 50, share: 50 / 160, isPda: true },
      ],
    },
    firstSeenData: {
      'wallet-one': 1767312000,
    },
    pdaLabels: {
      'pda-one': { known: 'Fixture pool' },
    },
    now: Date.parse('2026-01-04T00:00:00.000Z'),
  });

  assert.equal(snapshot.stats.realWallets, 2);
  assert.ok(snapshot.realRows[0].score > 0);
  assert.deepEqual(snapshot.coverage, { found: 1, total: 2 });
});

test('buildSnapshot keeps program-derived owners out of real wallets', () => {
  const wallet = 'Ar1HrwURVUrDRdGPpLDf22iG89XuehvMS8G34LRgkUmi';
  const programAccount = '67hSVB3eZkPj2npXKas1xmuCzKAknWyB5PsNj5CmkQ4i';
  const snapshot = buildSnapshot({
    holdersData: {
      fetchedAt: '2026-01-04T00:00:00.000Z',
      supplyUi: 150,
      stats: { launchDate: '2026-01-01T00:00:00.000Z' },
      holders: [
        { owner: wallet, amountUi: 50, share: 50 / 150, isPda: false },
        // Mislabeled upstream as a wallet; off-curve, so it can't be one.
        { owner: programAccount, amountUi: 100, share: 100 / 150, isPda: false },
      ],
    },
    now: Date.parse('2026-01-04T00:00:00.000Z'),
  });

  assert.deepEqual(snapshot.realRows.map((row) => row.owner), [wallet]);
  assert.equal(snapshot.stats.realWallets, 1);
  assert.equal(snapshot.stats.totalPoints, 150);
  const program = snapshot.programRows.find((row) => row.owner === programAccount);
  assert.equal(program.isPda, true);
  assert.equal(program.pdaLabel, 'Program account');
});

test('buildSnapshot uses the ledger for exact points, former holders and history', () => {
  const DAY = 86_400;
  const t0 = Date.parse('2026-05-12T00:00:00Z') / 1000;
  const raw = (ui) => String(ui * 1e9);
  const ledger = applyTransactions(createLedger(), [
    { sig: 'a', seq: 0, time: t0, events: [{ account: 'accA', owner: 'alice', from: null, to: raw(10) }] },
    { sig: 'b', seq: 1, time: t0 + DAY, events: [{ account: 'accB', owner: 'bob', from: null, to: raw(4) }] },
    { sig: 'c', seq: 2, time: t0 + 2 * DAY, events: [{ account: 'accA', owner: 'alice', from: raw(10), to: raw(6) }, { account: 'accB', owner: 'bob', from: raw(4), to: raw(0) }] },
  ]);
  const now = t0 + 4 * DAY;
  closeDaysUntil(ledger, now);
  const snapshot = buildSnapshot({
    holdersData: { fetchedAt: new Date(now * 1000).toISOString(), supplyUi: 6, holders: [{ owner: 'alice', amountUi: 6, share: 1, isPda: false }] },
    now: now * 1000,
    ledger,
  });

  const alice = snapshot.realRows[0];
  assert.equal(alice.score, 10 * 2 + 6 * 2); // balance actually held each day, not 6 × 4
  assert.equal(alice.daysHeld, 4);
  assert.equal(alice.exact, true);
  assert.deepEqual(snapshot.formerHolders.map((r) => [r.owner, r.points, r.daysHeld, r.peak]), [['bob', 4, 1, 4]]);
  assert.deepEqual(snapshot.holderTimeline.map((d) => d.holders), [1, 2, 1, 1, 1]); // May 12–15, then today
  assert.equal(snapshot.dailyTimeline.at(-1).points, 32 + 4); // everyone's points, incl. bob's
  assert.equal(snapshot.stats.totalPoints, 32 + 4); // the headline total keeps what bob earned
  assert.equal(snapshot.ledger.currentPoints, 32);
  assert.equal(snapshot.ledger.formerHolders, 1);
  assert.equal(snapshot.ledger.walletsEver, 2);
});

test('buildSnapshot falls back to the estimate when the ledger disagrees with the chain', () => {
  const ledger = applyTransactions(createLedger(), [
    { sig: 'a', seq: 0, time: Date.parse('2026-05-12T00:00:00Z') / 1000, events: [{ account: 'accA', owner: 'alice', from: null, to: String(10e9) }] },
  ]);
  const snapshot = buildSnapshot({
    holdersData: { supplyUi: 7, holders: [{ owner: 'alice', amountUi: 7, share: 1, isPda: false }] },
    firstSeenData: {},
    now: Date.parse('2026-05-14T00:00:00Z'),
    ledger,
  });
  assert.equal(snapshot.realRows[0].exact, false);
  assert.equal(snapshot.realRows[0].score, 7 * snapshot.realRows[0].daysHeld);
});

test('buildSnapshot names identified program accounts', () => {
  const kamino = '2NhLJRL9AeooN1DYv5b2LrcyCqZZbvrPp16N4gAjQEWk';
  const snapshot = buildSnapshot({
    holdersData: { supplyUi: 10, holders: [{ owner: kamino, amountUi: 10, share: 1, isPda: false }] },
    now: Date.parse('2026-01-04T00:00:00.000Z'),
  });
  assert.equal(snapshot.stats.realWallets, 0);
  assert.equal(snapshot.programRows[0].pdaLabel, 'Kamino (Raiku Market)');
});

test('buildSnapshot groups personal wallets by balance, lower bound included', () => {
  const amounts = [0.5, 1, 9.99, 10, 150, 1000];
  const snapshot = buildSnapshot({
    holdersData: {
      fetchedAt: '2026-01-04T00:00:00.000Z',
      supplyUi: 6171.49,
      stats: { launchDate: '2026-01-01T00:00:00.000Z' },
      holders: [
        ...amounts.map((amountUi, i) => ({ owner: `wallet-${i}`, amountUi, isPda: false })),
        { owner: 'pool', amountUi: 5000, isPda: true },
      ],
    },
    now: Date.parse('2026-01-04T00:00:00.000Z'),
  });

  assert.deepEqual(snapshot.holderSizes.map(({ min, max, wallets }) => [min, max, wallets]), [[0, 1, 1], [1, 10, 2], [10, 100, 1], [100, 1000, 1], [1000, null, 1]]);
  assert.equal(snapshot.holderSizes[1].amount, 10.99);
});

test('buildSnapshot labels Jupiter Lend and aggregates DeFi protocols', () => {
  const jupVault = '7s1da8DduuBFqGra5bJBjpnvL5E9mGzCuMk1Qkh4or2Z';
  const kamino = '2NhLJRL9AeooN1DYv5b2LrcyCqZZbvrPp16N4gAjQEWk';
  const snapshot = buildSnapshot({
    holdersData: {
      fetchedAt: '2026-12-17T00:00:00.000Z',
      supplyUi: 200,
      holders: [
        { owner: jupVault, amountUi: 150, share: 0.75, isPda: true, pdaProgram: 'jupeiUmn818Jg1ekPURTpr4mFo29p46vygyykFJ3wZC' },
        { owner: kamino, amountUi: 30, share: 0.15, isPda: true },
        { owner: 'Ar1HrwURVUrDRdGPpLDf22iG89XuehvMS8G34LRgkUmi', amountUi: 20, share: 0.1, isPda: false },
      ],
    },
    now: Date.parse('2026-12-17T00:00:00.000Z'),
  });
  const jupRow = snapshot.programRows.find((r) => r.owner === jupVault);
  assert.equal(jupRow.pdaLabel, 'Jupiter Lend (rkuSOL/USDC)');
  assert.equal(snapshot.defi.protocols[0].name, 'Jupiter Lend');
  assert.equal(snapshot.defi.protocols[0].amount, 150);
  assert.equal(snapshot.defi.protocols[1].name, 'Kamino');
  assert.equal(snapshot.defi.walletSupply, 20);
});

test('buildSnapshot combines multiple Exponent YT maturities while tracking active vs matured', () => {
  const t0 = Date.parse('2026-10-01T00:00:00Z') / 1000;
  const now = Date.parse('2026-12-17T00:00:00Z') / 1000;
  const octLedger = {
    vault: 'oct-vault', escrow: 'e1', maturity: Date.parse('2026-10-31T10:00:00Z') / 1000,
    transactions: 100, breaks: [], txMismatches: [], lastCheck: { positions: 10, mismatches: 0 },
    positions: { p1: { owner: 'alice', balance: String(10e9), since: t0, ytSeconds: 0, first: t0 } },
  };
  const janLedger = {
    vault: 'jan-vault', escrow: 'e2', maturity: Date.parse('2027-01-14T10:00:00Z') / 1000,
    transactions: 50, breaks: [], txMismatches: [], lastCheck: { positions: 5, mismatches: 0 },
    positions: { p2: { owner: 'alice', balance: String(25e9), since: now - 86_400 * 10, ytSeconds: 0, first: now - 86_400 * 10 } },
  };
  const snapshot = buildSnapshot({
    holdersData: { fetchedAt: new Date(now * 1000).toISOString(), supplyUi: 100, holders: [] },
    ytLedgers: [octLedger, janLedger],
    now: now * 1000,
  });
  assert.equal(snapshot.yt.markets.length, 2);
  assert.equal(snapshot.yt.markets[0].vault, 'jan-vault');
  assert.equal(snapshot.yt.markets[0].matured, false);
  assert.equal(snapshot.yt.markets[1].vault, 'oct-vault');
  assert.equal(snapshot.yt.markets[1].matured, true);
  assert.equal(snapshot.yt.matured, false);
  assert.equal(snapshot.yt.stakedNow, 25);
  assert.equal(snapshot.yt.transactions, 150);
  assert.equal(snapshot.yt.holders[0].owner, 'alice');
  assert.equal(snapshot.yt.holders[0].yt, 25);
  assert.equal(snapshot.yt.holders[0].maturedYt, 10);
  assert.ok(snapshot.yt.holders[0].points > snapshot.yt.markets[0].points);
});

test('former holders and wallets carry what they have in Jupiter Lend', async () => {
  const { createLedger, applyTransactions } = await import('./ledger.mjs');
  const T = Date.parse('2026-06-01T00:00:00Z') / 1000;
  const raw = (v) => String(v * 1e9);
  const owner = 'Ar1HrwURVUrDRdGPpLDf22iG89XuehvMS8G34LRgkUmi';
  const ledger = applyTransactions(createLedger(), [
    { sig: 'a', seq: 0, time: T, events: [{ account: 'x', owner, from: null, to: raw(50) }] },
    { sig: 'b', seq: 1, time: T + 86400, events: [{ account: 'x', owner, from: raw(50), to: '0' }] },
  ]);
  const lendLedger = { protocol: 'Jupiter Lend', owner: 'vault', transactions: 1, total: raw(50), liquidated: '0', recent: [[T + 86400, owner, raw(50)]], wallets: { [owner]: { amount: raw(50), first: T, last: T } } };
  const history = [{ date: '2026-05-01', rate: 1 }, { date: '2026-06-02', rate: 1.004 }];
  const snapshot = buildSnapshot({ holdersData: { supplyUi: 0, holders: [], stats: {} }, ledger, lendLedger, history, protocolHistory: [{ date: '2026-06-01', wallets: 1, protocols: {} }], now: (T + 2 * 86400) * 1000 });
  assert.equal(snapshot.formerHolders[0].lent, 50);
  assert.equal(snapshot.ledger.formerLending, 1);
  assert.equal(snapshot.flows.d7.exited.count, 0);
  assert.equal(snapshot.flows.d7.lent.count, 1);
  assert.equal(snapshot.lend.wallets.length, 1);
  assert.equal(snapshot.protocolHistory.length, 1);
  assert.ok(snapshot.stats.apy30dPct > 4 && snapshot.stats.apy30dPct < 5);
});
