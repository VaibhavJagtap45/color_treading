const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Circular countdown. The ring depletes over the current phase and the center
 * shows the seconds left, the phase label, and the round id.
 */
export default function CountdownTimer({ roundId, phase, timeLeft, phaseDuration }) {
  const fraction =
    phaseDuration > 0 ? Math.min(1, Math.max(0, timeLeft / phaseDuration)) : 0;
  const offset = CIRCUMFERENCE * (1 - fraction);
  const isBetting = phase === "betting";

  return (
    <div className="timer">
      <svg width="180" height="180" viewBox="0 0 180 180">
        <circle className="timer__track" cx="90" cy="90" r={RADIUS} />
        <circle
          className="timer__progress"
          cx="90"
          cy="90"
          r={RADIUS}
          transform="rotate(-90 90 90)"
          stroke={isBetting ? "#22d3ee" : "#f59e0b"}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="timer__center">
        <span className="timer__count">{timeLeft}</span>
        <span className="timer__label">
          {isBetting ? "Place your bets" : "Result"}
        </span>
        <span className="timer__round">Round #{roundId}</span>
      </div>
    </div>
  );
}
