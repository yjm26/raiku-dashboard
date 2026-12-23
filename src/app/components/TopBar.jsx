import { useEffect, useState } from 'react';
import Logo from './Logo.jsx';

export const NAV = [
  ['supply', 'Supply'],
  ['holders', 'Holders'],
  ['markets', 'Markets'],
  ['pool', 'Pool'],
  ['faq', 'Questions'],
];

// The section whose heading was passed last while scrolling.
function useCurrentSection() {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    const update = () => {
      const passed = NAV.map(([id]) => document.getElementById(id)).filter((el) => el && el.getBoundingClientRect().top < 160);
      setCurrent(passed.at(-1)?.id ?? null);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return current;
}

export default function TopBar() {
  const current = useCurrentSection();
  return <header className="sticky top-0 z-40 -mx-4 flex h-[64px] items-center justify-between gap-6 border-b border-rule bg-page px-4 sm:-mx-6 sm:px-6 lg:-mx-14 lg:h-[73px] lg:px-14">
    <a href="/" aria-label="raikustats, back to the top" className="text-[21px] text-ink no-underline"><Logo /></a>
    <div className="flex items-center gap-7">
      <nav className="hidden items-center gap-7 md:flex" aria-label="Sections">
        {NAV.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id ? 'true' : undefined} className={`flex items-center gap-2 text-[14px] no-underline transition-colors hover:text-ink ${current === id ? 'font-medium text-ink' : 'text-muted'}`}>
          {current === id ? <span className="h-[7px] w-[7px] bg-accent" aria-hidden="true" /> : null}{label}
        </a>)}
      </nav>
      <a href="https://raiku.com/stake" target="_blank" rel="noreferrer" className="btn btn-accent gap-0 whitespace-pre">Stake<span className="max-[379px]:hidden"> at raiku.com</span></a>
    </div>
  </header>;
}
