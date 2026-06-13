import { colorBackground } from "../lib/colors";

/** Horizontal strip of the last 20 results as colored dots (newest first). */
export default function HistoryStrip({ history }) {
  return (
    <div className="history">
      <span className="history__title">Last results</span>
      <div className="history__row">
        {history.length === 0 ? (
          <span className="history__empty">No results yet</span>
        ) : (
          history.map((r) => (
            <div
              key={r.roundId}
              className="history__dot"
              style={{ background: colorBackground(r.colors) }}
              title={`Round #${r.roundId}: ${r.number} (${r.colors.join(" + ")})`}
            >
              {r.number}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
