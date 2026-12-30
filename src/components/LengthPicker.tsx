import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';

/*
 * Square choice buttons (lengths, colours, densities), used on product cards and the
 * product page. The group is one Tab stop; arrow keys move between choices (a radio group).
 */
export function ChoicePicker({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: { value: string; label: ReactNode; swatch?: string; note?: string }[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  className?: string;
}) {
  const values = options.map((o) => o.value);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (values.indexOf(value) + step + values.length) % values.length;
    onChange(values[i]);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('.len')[i]?.focus();
  };
  return (
    <div className={`card-lengths pdp-lengths choice-picker ${className}`} role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={`len len-choice ${o.value === value ? 'is-on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.swatch && <span className="len-swatch" style={{ '--swatch': o.swatch } as CSSProperties} aria-hidden="true" />}
          <span>{o.label}</span>
          {o.note && <span className="len-note">{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

export function LengthPicker({
  lengths,
  value,
  onChange,
  label,
  className = '',
}: {
  lengths: number[];
  value: number;
  onChange: (l: number) => void;
  label: string;
  className?: string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = lengths[(lengths.indexOf(value) + step + lengths.length) % lengths.length];
    onChange(next);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('.len')[lengths.indexOf(next)]?.focus();
  };

  return (
    <div className={`card-lengths ${className}`} role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {lengths.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={l === value}
          tabIndex={l === value ? 0 : -1}
          className={`len ${l === value ? 'is-on' : ''}`}
          onClick={() => onChange(l)}
        >
          {l}″
        </button>
      ))}
    </div>
  );
}
