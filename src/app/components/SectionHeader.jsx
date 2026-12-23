// Section head as on raiku.com: title on the left half, one sentence on the right.
export default function SectionHeader({ id, title, aside = null }) {
  return <div className="mb-9 grid gap-x-8 gap-y-4 lg:mb-12 lg:grid-cols-2">
    <h2 id={id} className="h2">{title}</h2>
    {aside ? <p className="lede max-w-[560px] lg:pt-1.5">{aside}</p> : null}
  </div>;
}
