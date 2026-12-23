import { useEffect, useMemo, useRef, useState } from 'react';
import { CARD_HEIGHT, CARD_WIDTH, cardFacts, drawRankCard } from '../rank-card.js';

// The wallet's rank as an image to share, drawn in the browser.
export default function RankCard({ wallet, total, snapshotTime }) {
  const canvas = useRef(null);
  const [copied, setCopied] = useState(false);
  const facts = useMemo(() => cardFacts(wallet, total, snapshotTime), [wallet, total, snapshotTime]);
  useEffect(() => { drawRankCard(canvas.current, facts); }, [facts]);

  const link = () => {
    const url = new URL(window.location.origin);
    url.searchParams.set('wallet', wallet.owner);
    return url.toString();
  };
  function download() {
    canvas.current.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `raikustats-${wallet.owner.slice(0, 6)}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(link()); } catch { return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`${facts.rank} on the rkuSOL points leaderboard. ${facts.of}.`)}&url=${encodeURIComponent(link())}`;

  return <section aria-label="Rank card" className="min-w-0">
    <canvas ref={canvas} width={CARD_WIDTH} height={CARD_HEIGHT} role="img" aria-label={`${facts.rank}, ${facts.of}. ${facts.figures.map(([k, v]) => `${k}: ${v}`).join('. ')}.`} className="block aspect-[1200/630] w-full bg-accent" />
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className="btn btn-accent h-10 text-[14px]" onClick={download}>Download card</button>
      <a className="btn" href={post} target="_blank" rel="noreferrer">Post on X</a>
      <button type="button" className="btn" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>
    </div>
  </section>;
}
