// raikustats mark: three rising bars on Raiku's slant. One colour, always.
export const MARK_PATH = 'M0 96L20.78 60L42.78 60L22 96ZM28 96L66.11 30L88.11 30L50 96ZM56 96L111.43 0L124 0L124 16.33L78 96Z';
export const MARK_WIDTH = 124;
export const MARK_HEIGHT = 96;

export function Mark({ className = '' }) {
  return <svg className={className} viewBox={`0 0 ${MARK_WIDTH} ${MARK_HEIGHT}`} fill="currentColor" aria-hidden="true"><path d={MARK_PATH} /></svg>;
}

export default function Logo({ className = '' }) {
  return <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <Mark className="h-[0.86em] w-[1.11em]" />
    <span className="font-medium leading-none tracking-[-0.035em]">raikustats</span>
  </span>;
}
