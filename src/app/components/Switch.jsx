// A row of small on/off buttons. `options`: [[value, label], …].
export default function Switch({ label, options, value, onChange }) {
  return <div className="switch" role="group" aria-label={label}>
    {options.map(([option, name]) => <button key={String(option)} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>{name}</button>)}
  </div>;
}
