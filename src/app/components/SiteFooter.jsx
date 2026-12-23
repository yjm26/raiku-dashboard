import Logo from './Logo.jsx';
import { NAV } from './TopBar.jsx';

const Column = ({ title, links }) => <nav aria-label={title}>
  <p className="label m-0">{title}</p>
  <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0 text-[15px]">
    {links.map(([label, href]) => <li key={label}><a className="text-label no-underline underline-offset-4 hover:text-ink hover:underline" href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{label}</a></li>)}
  </ul>
</nav>;

export default function SiteFooter({ mint }) {
  return <footer className="-mx-4 mt-20 border-t border-rule px-4 pb-10 pt-14 sm:-mx-6 sm:px-6 lg:-mx-14 lg:mt-28 lg:px-14">
    <div className="grid grid-cols-2 gap-x-8 gap-y-12 lg:grid-cols-[minmax(0,2.4fr)_repeat(3,minmax(0,1fr))]">
      <div className="col-span-2 lg:col-span-1">
        <p className="m-0 text-[24px] text-ink"><Logo /></p>
        <p className="m-0 mt-6 max-w-[330px] text-[14px] leading-[1.6] text-muted">A community dashboard for rkuSOL. Estimates from public on-chain data, not official Raiku figures.</p>
      </div>
      <Column title="Page" links={NAV.map(([id, label]) => [label, `#${id}`])} />
      <Column title="Data" links={[
        ['Token on Solscan', mint ? `https://solscan.io/token/${mint}` : 'https://solscan.io'],
        ['Code on GitHub', 'https://github.com/yjm26/raiku-dashboard'],
        ['Snapshot (JSON)', '/data/dashboard.json'],
      ]} />
      <Column title="Raiku" links={[['Stake SOL', 'https://raiku.com/stake'], ['raiku.com', 'https://raiku.com'], ['Raiku on X', 'https://x.com/raikucom']]} />
    </div>
    <p className="m-0 mt-14 text-[14px] text-muted">Made by <a className="text-ink underline-offset-4 hover:underline" href="https://x.com/eunoiabluu" target="_blank" rel="noreferrer">@eunoiabluu</a></p>
  </footer>;
}
