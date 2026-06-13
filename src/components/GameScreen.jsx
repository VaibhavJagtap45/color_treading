import { useEffect, useRef, useState } from "react";
import { useGame } from "../hooks/useGame";
import CountdownTimer from "./CountdownTimer";
import WalletBar from "./WalletBar";
import ColorButtons from "./ColorButtons";
import NumberGrid from "./NumberGrid";
import ResultReveal from "./ResultReveal";
import HistoryStrip from "./HistoryStrip";
import Toast from "./Toast";
import "../styles/game.css";

const AMOUNTS = [10, 50, 100, 500];

export default function GameScreen() {
  const {
    connected,
    game,
    balance,
    lastResult,
    lastSettlement,
    history,
    placeBet,
    phaseDuration,
  } = useGame();

  const [color, setColor] = useState(null);
  const [number, setNumber] = useState(null);
  const [amount, setAmount] = useState(10);
  const [feedback, setFeedback] = useState(null); // { type: "ok" | "err", text }
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null); // { id, type, text }
  const toastTimer = useRef(null);

  const bettingOpen = connected && game.phase === "betting";
  const hasTarget = color !== null || number !== null;
  const affordable = balance != null && amount <= balance;
  const canBet = bettingOpen && hasTarget && affordable && !submitting;

  // A settlement balanceUpdate (only sent to players who bet) drives the toast.
  useEffect(() => {
    if (!lastSettlement) return;
    const won = lastSettlement.winnings > 0;
    setToast({
      id: lastSettlement.roundId,
      type: won ? "win" : "loss",
      text: won ? `You won ${lastSettlement.winnings} coins!` : "Better luck next round",
    });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(toastTimer.current);
  }, [lastSettlement]);

  // Color and number are mutually exclusive (server accepts exactly one target).
  const selectColor = (c) => {
    setColor(c);
    setNumber(null);
  };
  const selectNumber = (n) => {
    setNumber(n);
    setColor(null);
  };

  async function handlePlaceBet() {
    if (!canBet) return;
    const payload = color !== null ? { color, amount } : { number, amount };
    setSubmitting(true);
    setFeedback(null);

    const ack = await placeBet(payload);
    setSubmitting(false);

    if (ack.ok) {
      const pick = color !== null ? color : `#${number}`;
      setFeedback({ type: "ok", text: `Bet placed on ${pick} for ${amount} coins.` });
      setColor(null);
      setNumber(null);
    } else {
      setFeedback({ type: "err", text: ack.reason || "Bet rejected." });
    }
  }

  const showReveal = game.phase === "result" && lastResult;

  return (
    <div className="screen">
      {toast && <Toast key={toast.id} {...toast} onClose={() => setToast(null)} />}

      <WalletBar balance={balance} connected={connected} />

      <main className="board">
        <CountdownTimer
          roundId={game.roundId}
          phase={game.phase}
          timeLeft={game.timeLeft}
          phaseDuration={phaseDuration}
        />

        {showReveal && <ResultReveal key={lastResult.roundId} result={lastResult} />}

        <HistoryStrip history={history} />

        <section className="picker">
          <h2 className="picker__title">Pick a color</h2>
          <ColorButtons selected={color} onSelect={selectColor} disabled={!bettingOpen} />

          <h2 className="picker__title">…or a number</h2>
          <NumberGrid selected={number} onSelect={selectNumber} disabled={!bettingOpen} />
        </section>

        <section className="bet">
          <div className="amounts">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                className={`amount ${amount === a ? "is-selected" : ""}`}
                onClick={() => setAmount(a)}
                disabled={!bettingOpen}
              >
                {a}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="placebet"
            onClick={handlePlaceBet}
            disabled={!canBet}
          >
            {!bettingOpen
              ? "Betting closed"
              : !hasTarget
              ? "Select a color or number"
              : !affordable
              ? "Insufficient balance"
              : `Place Bet · ${amount}`}
          </button>

          {feedback && (
            <p className={`feedback feedback--${feedback.type}`}>{feedback.text}</p>
          )}
        </section>
      </main>
    </div>
  );
}
