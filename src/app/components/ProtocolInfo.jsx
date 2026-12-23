import ExternalLink from './ExternalLink.jsx';

const XIcon = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>;

const GlobeIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>;

// Where rkuSOL's yield comes from, as stated on raiku.com/stake.
const STREAMS = [
  ['Base', 'SOL staking rewards', 'Earning today.', true],
  ['Variable', 'Validator MEV', 'Earning today.', true],
  ['Planned', 'Additional staker rewards', "Funded by Raiku's execution business. Not live today.", false],
];

export default function ProtocolInfo() {
  return <aside aria-labelledby="about-title" className="min-w-0">
    <h2 id="about-title" className="h2">About rkuSOL.</h2>
    <p className="lede mt-6">Raiku&apos;s liquid staking token: SOL delegated to validators running Raiku&apos;s client. It can be held, traded or used as collateral while the stake keeps earning.</p>
    <p className="m-0 mt-4 text-[15px] leading-[1.6] text-muted">Raiku is building Blackline, trading software that runs next to its own validator. The more SOL is staked with Raiku, the more often that validator builds blocks.</p>
    <h3 className="m-0 mt-10 text-[17px] font-medium text-ink">Where the yield comes from</h3>
    <ul className="rule-top m-0 mt-4 list-none p-0">
      {STREAMS.map(([kind, name, status, live]) => <li key={name} className="grid grid-cols-[84px_minmax(0,1fr)] gap-3 border-b border-rule py-4">
        <span className="label pt-1">{kind}</span>
        <span className="min-w-0">
          <span className={`block text-[16px] text-ink ${live ? '' : 'underline decoration-[var(--tick)] decoration-dashed underline-offset-[5px]'}`}>{name}</span>
          <span className="mt-0.5 block text-[14px] text-muted">{status}</span>
        </span>
      </li>)}
    </ul>
    <div className="mt-6 flex flex-wrap gap-2">
      <ExternalLink aria-label="Raiku website" className="btn" href="https://raiku.com/stake" icon={false}><GlobeIcon />raiku.com</ExternalLink>
      <ExternalLink aria-label="Raiku on X" className="btn" href="https://x.com/raikucom" icon={false}><XIcon />@raikucom</ExternalLink>
    </div>
  </aside>;
}
