// A group's fill as a small square, for legends and rows.
export default function Swatch({ group, className = 'h-2.5 w-2.5' }) {
  return <span className={`fill-${group} block shrink-0 ${className}`} aria-hidden="true" />;
}
