import type { KeyboardEvent } from 'react';

/*
 * Square length buttons, one per length, used on product cards and the product page.
 * The group is one Tab stop; arrow keys move between lengths (a radio group).
 */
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
