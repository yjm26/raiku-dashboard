// raikustats mark: an R built from three rows of data. One colour, always.
export const MARK_PATH = 'M0 0H78L96 18V28H0ZM0 34H96V44L78 62H0ZM0 68H28V96H0ZM42 68H68L96 96H70Z';

export function Mark({ className = '' }) {
  return <svg className={className} viewBox="0 0 96 96" fill="currentColor" aria-hidden="true"><path d={MARK_PATH} /></svg>;
}

export default function Logo({ className = '' }) {
  return <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <Mark className="h-[1em] w-[1em]" />
    <span className="font-medium leading-none tracking-[-0.035em]">raikustats</span>
  </span>;
}
