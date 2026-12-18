export default function ArrowGlyph() {
  return (
    <svg className="m-arrow" viewBox="0 0 14 14" aria-hidden="true">
      <line className="m-arrow__stem" x1="1" y1="7" x2="10" y2="7" />
      <polyline className="m-arrow__head" points="6 3 10.5 7 6 11" />
    </svg>
  );
}
