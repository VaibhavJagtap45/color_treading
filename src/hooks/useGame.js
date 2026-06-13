import { useCallback, useEffect, useState } from "react";
import { socket } from "../socket";

// Phase lengths are fixed by the server engine; the client mirrors them so the
// countdown ring can be drawn as a fraction of the current phase.
const BETTING_SECONDS = 25;
const RESULT_SECONDS = 5;

/**
 * Owns the live game connection: subscribes to server events and exposes a
 * promise-based placeBet() that resolves with the server's ack.
 */
export function useGame() {
  const [connected, setConnected] = useState(socket.connected);
  const [game, setGame] = useState({ roundId: 0, phase: "betting", timeLeft: 0 });
  const [balance, setBalance] = useState(null);
  const [lastResult, setLastResult] = useState(null); // { roundId, number, colors }
  const [lastSettlement, setLastSettlement] = useState(null); // { roundId, winnings }
  const [history, setHistory] = useState([]); // newest first, max 20

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onGameState = (s) => setGame(s);
    const onHistorySync = (h) => setHistory(Array.isArray(h) ? h.slice(0, 20) : []);
    const onResult = (r) => {
      setLastResult(r);
      setHistory((prev) => {
        if (prev[0]?.roundId === r.roundId) return prev; // dedup replays
        const entry = { roundId: r.roundId, number: r.number, colors: r.colors };
        return [entry, ...prev].slice(0, 20);
      });
    };
    const onBalance = (b) => {
      setBalance(b.balance);
      // Settlement updates also carry the round's winnings.
      if (typeof b.winnings === "number") {
        setLastSettlement({ roundId: b.roundId, winnings: b.winnings });
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("gameState", onGameState);
    socket.on("historySync", onHistorySync);
    socket.on("balanceUpdate", onBalance);
    socket.on("roundResult", onResult);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("gameState", onGameState);
      socket.off("historySync", onHistorySync);
      socket.off("balanceUpdate", onBalance);
      socket.off("roundResult", onResult);
    };
  }, []);

  // Emits placeBet and resolves with the server ack { ok, bet, balance } / { ok:false, reason }.
  const placeBet = useCallback((payload) => {
    return new Promise((resolve) => {
      socket.emit("placeBet", payload, (ack) =>
        resolve(ack || { ok: false, reason: "No response from server." })
      );
    });
  }, []);

  const phaseDuration = game.phase === "betting" ? BETTING_SECONDS : RESULT_SECONDS;

  return {
    connected,
    game,
    balance,
    lastResult,
    lastSettlement,
    history,
    placeBet,
    phaseDuration,
  };
}
