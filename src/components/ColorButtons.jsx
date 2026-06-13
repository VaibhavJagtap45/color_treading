const COLORS = [
  { key: "red", label: "Red", mult: "2x" },
  { key: "green", label: "Green", mult: "2x" },
  { key: "violet", label: "Violet", mult: "4.5x" },
];

/** Three color picks. Selecting one is mutually exclusive with a number pick. */
export default function ColorButtons({ selected, onSelect, disabled }) {
  return (
    <div className="colors">
      {COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          className={`color color--${c.key} ${selected === c.key ? "is-selected" : ""}`}
          onClick={() => onSelect(c.key)}
          disabled={disabled}
        >
          <span className="color__label">{c.label}</span>
          <span className="color__mult">{c.mult}</span>
        </button>
      ))}
    </div>
  );
}
