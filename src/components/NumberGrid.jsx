const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// Visually echo the server's number->color mapping.
function colorClass(n) {
  if (n === 0) return "num--redviolet";
  if (n === 5) return "num--greenviolet";
  return n % 2 === 0 ? "num--red" : "num--green";
}

/** Grid of 0–9. Selecting one is mutually exclusive with a color pick. */
export default function NumberGrid({ selected, onSelect, disabled }) {
  return (
    <div className="numbers">
      {NUMBERS.map((n) => (
        <button
          key={n}
          type="button"
          className={`num ${colorClass(n)} ${selected === n ? "is-selected" : ""}`}
          onClick={() => onSelect(n)}
          disabled={disabled}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
