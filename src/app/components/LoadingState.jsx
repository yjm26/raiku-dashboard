import AppShell from './AppShell.jsx';
import Logo from './Logo.jsx';
import { NAV } from './TopBar.jsx';

// Skeleton of the top of the dashboard, shown while the snapshot loads. `npm run skeleton` writes a
// static copy into index.html so it paints before the JS bundle runs.
const PRIMARY = ['Supply', 'TVL', 'Real wallets', 'Total estimated points'];
const SECONDARY = ['APY', 'rkuSOL rate', 'Holders', 'Official holders', 'Top-10 concentration', 'YT points (3×)'];
const bar = (className) => <span className={`skeleton block ${className}`} />;

export default function LoadingState() {
  return <AppShell>
    <header className="-mx-4 flex h-[64px] items-center justify-between gap-6 border-b border-rule px-4 sm:-mx-6 sm:px-6 lg:-mx-14 lg:h-[73px] lg:px-14">
      <span className="text-[21px] text-ink"><Logo /></span>
      <div className="flex items-center gap-7" aria-hidden="true">
        <div className="hidden items-center gap-7 text-[14px] text-muted md:flex">{NAV.map(([id, label]) => <span key={id}>{label}</span>)}</div>
        <span className="btn btn-accent gap-0 whitespace-pre">Stake<span className="max-[379px]:hidden"> at raiku.com</span></span>
      </div>
    </header>
    <main className="app-main min-w-0" aria-busy="true">
      <p className="sr-only" role="status">Loading dashboard snapshot</p>
      <div aria-hidden="true">
        <div className="grid gap-x-12 gap-y-14 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:pt-[72px]">
          <div className="flex min-w-0 flex-col justify-center">
            <p className="h1">Who holds <em className="font-light">rkuSOL.</em></p>
            <p className="lede mt-6 max-w-[520px]">Every wallet&apos;s balance and estimated points, and where the rest of the supply sits. Rebuilt from all rkuSOL transactions since launch.</p>
            <div className="mt-9 flex max-w-[560px] flex-col gap-2 sm:flex-row">{bar('h-12 sm:flex-1')}{bar('h-12 sm:w-[142px]')}</div>
            <p className="label m-0 mt-4">{bar('h-[17px] w-60')}</p>
          </div>
          <div className="min-w-0 lg:pt-1">
            <div className="crop p-2.5 sm:p-3"><div className="grid grid-cols-10 gap-[3px] sm:gap-1">{Array.from({ length: 100 }, (_, i) => <span key={i} className="fill-wallets block h-[18px] sm:h-[27px]" />)}</div></div>
            <div className="mt-5 h-[70px]" />
          </div>
        </div>
        <div className="mt-16 lg:mt-20">
          <div className="rule-top grid grid-cols-2 gap-px bg-rule lg:grid-cols-4">
            {PRIMARY.map((label) => <div key={label} className="bg-surface py-5 pr-4 [&:nth-child(even)]:pl-4 lg:py-6 lg:pr-6 lg:[&:nth-child(n+2)]:pl-6">
              <p className="label m-0 truncate">{label}</p>{bar('mt-3 h-[28px] w-3/4 sm:h-[40px]')}{bar('mt-3 h-3 w-1/2')}<div className="h-[56px]" />
            </div>)}
          </div>
          <div className="grid grid-cols-2 gap-px border-b border-t border-rule bg-rule sm:grid-cols-3 xl:grid-cols-6">
            {SECONDARY.map((label, i) => <div key={label} className={`min-w-0 bg-surface py-5 pr-4 ${i % 6 ? 'xl:pl-5' : ''}`}><p className="label m-0 truncate">{label}</p>{bar('mt-2 h-[25px] w-20')}</div>)}
          </div>
        </div>
      </div>
    </main>
  </AppShell>;
}
