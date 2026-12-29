/*
 * The footer drawing, as if done with a thick marker: a wide-tooth comb and a lock
 * of wavy hair falling in an S and ending in a curl, with a full stop that echoes
 * the one in the "velvety." logo. Original artwork for Velvety Hairs. Decorative only.
 */
export function FooterArt() {
  return (
    <svg className="footer-art" viewBox="0 0 640 340" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {/* a wide-tooth comb, tilted */}
        <g transform="rotate(-14 170 190)" strokeWidth="17">
          <path d="M52 150c60-6 172-8 240 2" />
          <path d="M64 152l-2 98M100 151l1 104M136 150l-1 100M172 150l1 106M208 151l-1 98M244 152l1 102M280 153l-2 88" />
        </g>
        {/* a lock of wavy hair: three strands falling together, ending in a curl */}
        <path strokeWidth="17" d="M392 34c-46 40-48 82-8 116 42 36 36 82-6 112-28 20-30 52-4 60 24 8 40-16 24-34" />
        <path strokeWidth="14" d="M420 38c-40 38-38 76 0 108 44 38 40 86 -2 118-18 14-16 34 4 36" />
        <path strokeWidth="12" d="M446 46c-32 34-28 66 6 94 38 32 36 74 4 104" />
      </g>
      {/* the full stop */}
      <ellipse cx="566" cy="290" rx="22" ry="20" transform="rotate(-18 566 290)" fill="currentColor" />
    </svg>
  );
}
