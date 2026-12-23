// Ends the page the way raiku.com does: one ink plate, one action.
export default function ClosingPlate() {
  function openLookup() {
    window.scrollTo({ top: 0 });
    document.getElementById('wallet-lookup-input')?.focus({ preventScroll: true });
  }
  return <section className="plate section px-7 py-16 sm:px-16 sm:py-20" aria-labelledby="closing-title">
    <h2 id="closing-title" className="h1 max-w-[900px] text-page">Find your rank and share the card.</h2>
    <div className="mt-9 grid gap-x-12 gap-y-7 lg:grid-cols-2">
      <p className="m-0 max-w-[510px] text-[17px] leading-[1.6] text-on-ink-78">Look up any wallet that has held rkuSOL. Its rank, points and days held come as an image you can download.</p>
      <div><button type="button" className="btn btn-accent border-page bg-page text-ink hover:border-on-ink-78 hover:bg-on-ink-78 hover:text-ink" onClick={openLookup}>Look up a wallet</button></div>
    </div>
  </section>;
}
