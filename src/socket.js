// Local, browser-only game engine — a drop-in replacement for the Socket.IO
// backend. There is NO server: every browser runs its own continuous round
// loop, draws its own results, and keeps its own wallet in localStorage.
//
// It exposes the same minimal surface the app used before (`connected`, `on`,
// `off`, `emit("placeBet", payload, ack)`), so useGame.js and the components
// don't change. Events mirror the old server exactly:
//   gameState    -> { roundId, phase, timeLeft }   (every second)
//   roundResult  -> { roundId, number, colors }    (when the draw is made)
//   balanceUpdate-> { balance } | { balance, roundId, winnings }  (on bet/settle)
//   historySync  -> [{ roundId, number, colors, time }, ...]      (on subscribe)
//
// Tradeoff vs. the server: each browser is independent and the balance lives in
// localStorage, so it's editable by the user. Fine for a single-player demo,
// not for real-money play.

// --- Round timing (matches the old engine): 25s betting + 5s result = 30s. ---
const BETTING_MS = 25_000;
const RESULT_MS = 5_000;
const ROUND_MS = BETTING_MS + RESULT_MS;
const HISTORY_LIMIT = 20;

const STARTING_BALANCE = 1000;
const STORAGE_KEY = "colorgame:wallet";

// Payout multipliers (unchanged from the server).
const PAYOUTS = Object.freeze({ red: 2, green: 2, violet: 4.5, number: 9 });
const VALID_COLORS = ["red", "green", "violet"];

/**
 * Map a winning number (0–9) to its colors.
 *   0 -> red + violet, 5 -> green + violet, odd -> green, even -> red
 */
function colorsForNumber(n) {
  if (n === 0) return ["red", "violet"];
  if (n === 5) return ["green", "violet"];
  return n % 2 === 0 ? ["red"] : ["green"];
}

// Uniform integer in [0, 9] from the browser CSPRNG. Rejection sampling drops
// the top 6 byte values (250–255) so there's no modulo bias toward 0–5.
function drawNumber() {
  const buf = new Uint8Array(1);
  const limit = 250; // 256 - (256 % 10)
  let v;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= limit);
  return v % 10;
}

// --- Persistent (per-browser) wallet. ---
function loadBalance() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw != null) {
      const n = Number(JSON.parse(raw).balance);
      if (Number.isFinite(n)) return n;
    }
  } catch {
    /* corrupt/unavailable storage -> fall back to the starting balance */
  }
  return STARTING_BALANCE;
}
function saveBalance(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ balance: value }));
  } catch {
    /* storage may be disabled (private mode) — game still runs in-memory */
  }
}

// --- Engine state. ---
let roundId = 0;
let phase = "betting"; // "betting" | "result"
let roundStartTime = 0;
let result = null; // null while betting; { roundId, number, colors } in result
let history = []; // newest-first, capped at HISTORY_LIMIT
let balance = loadBalance();
let bets = []; // bets for the in-flight round: { roundId, color, number, amount }

function currentGameState() {
  const elapsed = Date.now() - roundStartTime;
  const phaseEndMs = phase === "betting" ? BETTING_MS : ROUND_MS;
  const timeLeft = Math.max(0, Math.ceil((phaseEndMs - elapsed) / 1000));
  return { roundId, phase, timeLeft };
}

// --- Tiny event bus mimicking the socket.io client subset the app uses. ---
const listeners = new Map(); // event -> Set<callback>

function fire(event, payload) {
  const set = listeners.get(event);
  if (!set) return;
  // Snapshot so a handler unsubscribing mid-iteration can't corrupt the loop.
  for (const cb of [...set]) cb(payload);
}

// Replay current state to a freshly-added listener on the next microtask. This
// mirrors the server pushing an initial sync on connect, so a component that
// subscribes after the loop has already started still hydrates immediately.
function scheduleInitialSync(event, cb) {
  queueMicrotask(() => {
    if (!listeners.get(event)?.has(cb)) return; // already unsubscribed
    switch (event) {
      case "connect":
        cb();
        break;
      case "gameState":
        cb(currentGameState());
        break;
      case "balanceUpdate":
        cb({ balance });
        break;
      case "historySync":
        cb(history.slice());
        break;
      case "roundResult":
        if (phase === "result" && result) cb({ ...result });
        break;
      default:
        break;
    }
  });
}

// --- Betting + settlement (ported from the old gameSocket.js). ---
function normalizeBet(payload) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, reason: "Invalid bet payload." };
  }
  let { color, number, amount } = payload;

  amount = Number(amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: "Bet amount must be a positive number." };
  }

  const hasColor = color !== undefined && color !== null && color !== "";
  const hasNumber = number !== undefined && number !== null && number !== "";
  if (hasColor === hasNumber) {
    return { ok: false, reason: "Bet on exactly one of a color or a number." };
  }

  if (hasColor) {
    color = String(color).toLowerCase();
    if (!VALID_COLORS.includes(color)) {
      return { ok: false, reason: `Color must be one of: ${VALID_COLORS.join(", ")}.` };
    }
    return { ok: true, color, number: null, amount };
  }

  number = Number(number);
  if (!Number.isInteger(number) || number < 0 || number > 9) {
    return { ok: false, reason: "Number must be an integer 0–9." };
  }
  return { ok: true, color: null, number, amount };
}

function placeBet(payload) {
  if (phase !== "betting") {
    return { ok: false, reason: "Betting is closed for this round." };
  }
  const parsed = normalizeBet(payload);
  if (!parsed.ok) return parsed;

  const { color, number, amount } = parsed;
  if (balance < amount) return { ok: false, reason: "Insufficient balance." };

  balance -= amount;
  saveBalance(balance);
  const bet = { roundId, color, number, amount };
  bets.push(bet);

  fire("balanceUpdate", { balance });
  return { ok: true, bet, balance };
}

function settleRound() {
  const settling = bets.filter((b) => b.roundId === result.roundId);
  bets = [];
  if (settling.length === 0) return; // nothing wagered this round

  let winnings = 0;
  for (const bet of settling) {
    if (bet.color && result.colors.includes(bet.color)) {
      winnings += bet.amount * PAYOUTS[bet.color];
    } else if (bet.number !== null && bet.number === result.number) {
      winnings += bet.amount * PAYOUTS.number;
    }
  }

  if (winnings > 0) {
    balance += winnings;
    saveBalance(balance);
  }
  // Emit even on a loss (winnings: 0) so the result toast still fires.
  fire("balanceUpdate", { balance, roundId: result.roundId, winnings });
}

// --- Continuous round loop. ---
function startRound() {
  roundId += 1;
  phase = "betting";
  roundStartTime = Date.now();
  result = null;
  bets = [];

  fire("gameState", currentGameState());
  setTimeout(endBetting, BETTING_MS);
  setTimeout(endRound, ROUND_MS);
}

function endBetting() {
  const number = drawNumber();
  result = { roundId, number, colors: colorsForNumber(number) };
  phase = "result";

  fire("roundResult", { ...result });
  settleRound();
  fire("gameState", currentGameState());
}

function endRound() {
  if (result) {
    history.unshift({
      roundId: result.roundId,
      number: result.number,
      colors: result.colors,
      time: Date.now(),
    });
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;
    fire("historySync", history.slice());
  }
  startRound();
}

// Kick off the loop and a 1s state ticker (so the countdown stays live).
startRound();
const ticker = setInterval(() => fire("gameState", currentGameState()), 1000);

// Avoid stacking duplicate tickers across Vite HMR reloads in dev.
if (import.meta.hot) {
  import.meta.hot.dispose(() => clearInterval(ticker));
}

// --- Public object: same shape the app expects from the socket.io client. ---
export const socket = {
  connected: true,

  on(event, cb) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(cb);
    scheduleInitialSync(event, cb);
    return this;
  },

  off(event, cb) {
    listeners.get(event)?.delete(cb);
    return this;
  },

  emit(event, payload, ack) {
    if (event === "placeBet") {
      const outcome = placeBet(payload);
      if (typeof ack === "function") {
        ack(
          outcome.ok
            ? { ok: true, bet: outcome.bet, balance: outcome.balance }
            : { ok: false, reason: outcome.reason }
        );
      }
    }
    return this;
  },

  // No-ops kept for interface parity (autoConnect/manual connect aren't needed).
  connect() {
    return this;
  },
  disconnect() {
    return this;
  },
};
