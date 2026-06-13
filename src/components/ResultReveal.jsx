import { colorBackground } from "../lib/colors";

/**
 * Animated reveal of a round's winning number + colors. Mount it with a
 * `key={roundId}` so the entry animation replays for every new result.
 */
export default function ResultReveal({ result }) {
  if (!result) return null;

  return (
    <div className="reveal" role="status" aria-live="polite">
      <div
        className="reveal__badge"
        style={{ background: colorBackground(result.colors) }}
      >
        <span className="reveal__number">{result.number}</span>
      </div>
      <div className="reveal__meta">
        <span className="reveal__label">Winning number</span>
        <span className="reveal__colors">{result.colors.join(" + ")}</span>
      </div>
    </div>
  );
}
