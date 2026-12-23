import { useMemo, useState } from 'react';
import HoldersTable from './HoldersTable.jsx';
import PointsTable from './PointsTable.jsx';
import FormerHoldersTable from './FormerHoldersTable.jsx';
import YtTable from './YtTable.jsx';
import Switch from './Switch.jsx';

const PAGE_SIZE = 20;

// Filter, then sort the whole list, then page it (sorting only the visible page would mislead).
function usePagedRows(rows, filter, typeFilter, sortKey, sortDir, page) {
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    let out = rows;
    if (q) out = out.filter((r) => r.owner.toLowerCase().includes(q) || String(r.pdaLabel || '').toLowerCase().includes(q));
    if (typeFilter !== 'all') {
      out = out.filter((r) => {
        if (typeFilter === 'wallet') return !r.isPda;
        if (typeFilter === 'pool') return r.isPda && r.pdaLabel && !r.pdaLabel.includes('Closed');
        if (typeFilter === 'closed') return r.isPda && r.pdaLabel && r.pdaLabel.includes('Closed');
        return true;
      });
    }
    if (sortKey) {
      const dir = sortDir === 'desc' ? -1 : 1;
      // Points and days held apply to wallets only, so programs have no value to sort by.
      const value = (r) => (r.isPda && (sortKey === 'score' || sortKey === 'daysHeld') ? null : r[sortKey]);
      out = [...out].sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        if (va == null || vb == null) return (va == null) - (vb == null);
        if (typeof va === 'string') return va.localeCompare(vb) * dir;
        return (va - vb) * dir;
      });
    }
    return out;
  }, [rows, filter, typeFilter, sortKey, sortDir]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  return { filtered, pageRows, totalPages, safePage };
}

const tabClass = (active) => `shrink-0 whitespace-nowrap border-b-2 px-0.5 pb-3 pt-2 text-[15px] transition-colors ${active ? 'border-accent-line font-medium text-ink' : 'border-transparent text-muted hover:text-ink'}`;
// All holders opens with the largest balance first; the other tabs come sorted by points.
const DEFAULT_SORT = { holders: 'amount' };
const COUNT_LABEL = { holders: 'accounts', points: 'wallets', former: 'former holders', yt: 'wallets' };

export default function DataSection({ rows = [], allRows = [], former = null, yt = null }) {
  const [tab, setTab] = useState('holders');
  const [ytMarketId, setYtMarketId] = useState('all');
  const [filter, setFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState(DEFAULT_SORT.holders);
  const [sortDir, setSortDir] = useState('desc');

  const ytMarkets = Array.isArray(yt?.markets) && yt.markets.length > 1 ? yt.markets : null;
  const activeYtMarket = ytMarkets && ytMarketId !== 'all'
    ? ytMarkets.find((m) => m.id === ytMarketId) || null
    : null;
  const ytRowsSource = activeYtMarket ? activeYtMarket.holders : (yt?.holders || []);
  const ytMatured = activeYtMarket
    ? Boolean(activeYtMarket.matured)
    : Boolean(yt?.matured ?? (yt?.maturityMs ? Date.now() >= yt.maturityMs : false));

  const rowsSource = tab === 'yt' ? ytRowsSource : tab === 'former' ? former || [] : tab === 'holders' && allRows.length ? allRows : rows;

  function changeTab(next) {
    setTab(next);
    setSortKey(DEFAULT_SORT[next] ?? null);
    setSortDir('desc');
    setPage(1);
  }

  function changePage(next) {
    setPage(Math.min(Math.max(1, next), totalPages));
  }

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(1);
  }

  const { filtered, pageRows, totalPages, safePage } = usePagedRows(rowsSource, filter, tab === 'holders' ? typeFilter : 'all', sortKey, sortDir, page);
  const startRank = (safePage - 1) * PAGE_SIZE;

  const lending = (former || []).filter((row) => row.lent).length;

  return (
    <section aria-labelledby="data-title" className="mt-16 lg:mt-24">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <h3 id="data-title" className="h3">Every wallet and program</h3>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {tab === 'holders' ? <select aria-label="Filter by type" className="field h-10 w-auto shrink-0 pr-2 text-[14px]" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="all">All types</option>
            <option value="wallet">Wallets</option>
            <option value="pool">Pools and programs</option>
            <option value="closed">Closed accounts</option>
          </select> : null}
          <input aria-label="Filter holders" className="field h-10 min-w-0 flex-1 font-mono text-[13px] sm:w-64 sm:flex-none" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} placeholder="Address or protocol" autoComplete="off" spellCheck={false} />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <div className="flex min-w-0 max-w-full gap-6 overflow-x-auto" role="tablist" aria-label="Holder data views">
          <button role="tab" aria-selected={tab === 'holders'} className={tabClass(tab === 'holders')} onClick={() => changeTab('holders')}>All holders</button>
          <button role="tab" aria-selected={tab === 'points'} className={tabClass(tab === 'points')} onClick={() => changeTab('points')}>Points leaderboard</button>
          {former ? <button role="tab" aria-selected={tab === 'former'} className={tabClass(tab === 'former')} onClick={() => changeTab('former')}>Former holders</button> : null}
          {yt ? <button role="tab" aria-selected={tab === 'yt'} className={tabClass(tab === 'yt')} onClick={() => changeTab('yt')}>YT on Exponent</button> : null}
        </div>
        <span className="label pb-3 pt-2 tabular-nums">{filtered.length.toLocaleString('en-US')} {COUNT_LABEL[tab]}</span>
      </div>
      {tab === 'former' ? <p className="m-0 mt-4 max-w-[760px] text-[14px] text-muted">Wallets that held rkuSOL at some point since launch and hold none today. Points are what they earned while holding.{lending ? ` ${lending} of them didn't sell: their rkuSOL is in Jupiter Lend.` : ''}</p> : null}
      {tab === 'yt' ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-[14px] text-muted">
            Staked YT-rkuSOL on Exponent. Estimates only; not part of the points leaderboard.
          </p>
          {ytMarkets ? <Switch label="Exponent maturity" value={ytMarketId} onChange={(id) => { setYtMarketId(id); setPage(1); }} options={[['all', 'All'], ...ytMarkets.map((m) => [m.id, `${m.label}${m.matured ? ' · Matured' : ' · Active'}`])]} /> : null}
        </div>
      ) : null}
      {tab === 'holders' ? <HoldersTable rows={pageRows} startRank={startRank} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
        : tab === 'points' ? <PointsTable rows={pageRows} startRank={startRank} exact={Boolean(former)} />
          : tab === 'yt' ? <YtTable rows={pageRows} startRank={startRank} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} pointsPerDay={yt.pointsPerYtDay} matured={ytMatured} />
            : <FormerHoldersTable rows={pageRows} startRank={startRank} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />}
      <nav className="mt-4 flex items-center justify-between gap-3" aria-label="Holder data pagination">
        <span className="label tabular-nums">Page {safePage} of {totalPages}</span>
        <div className="flex gap-2">
          <button type="button" className="btn" disabled={safePage <= 1} onClick={() => changePage(safePage - 1)}>Previous</button>
          <button type="button" className="btn" disabled={safePage >= totalPages} onClick={() => changePage(safePage + 1)}>Next</button>
        </div>
      </nav>
    </section>
  );
}
