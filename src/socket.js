// Frontend-only MOCK of the game's Socket.IO connection.
//
// The entire color-prediction round loop runs in the browser with fake data —
// there is NO backend. This object exposes the exact surface useGame.js relies
// on, so nothing else in the app needs to change:
//   .connected, .connect(), .disconnect(), .on(), .off(),
//   .emit("placeBet", payload, ack)
//
// To go back to a real server, restore the socket.io-client version of this file.

const BETTING_MS = 25_000;
const RESULT_MS = 5_000;
const ROUND_MS = BETTING_MS + RESULT_MS; // 30s, matches the real engine
const HISTORY_LIMIT = 20;
const STARTING_BALANCE = 1000;

// Same payout multipliers the real server uses.
const PAYOUTS = { red: 2, green: 2, violet: 4.5, number: 9 };
const VALID_COLORS = ["red", "green", "violet"];

/** Map a winning number (0–9) to its colors — identical to the server rule. */
function colorsForNumber(n) {
  if (n === 0) return ["red", "violet"];
  if (n === 5) return ["green", "violet"];
  return n % 2 === 0 ? ["red"] : ["green"];
}

function drawNumber() {
  return Math.floor(Math.random() * 10);
}

/** Validate/coerce a raw { color, number, amount } payload into one wager. */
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

class MockSocket {
  constructor() {
    this._listeners = new Map();
    this.connected = false;

    this._roundId = 0;
    this._phase = "betting";
    this._roundStart = 0;
    this._result = null;
    this._history = [];
    this._balance = STARTING_BALANCE;
    this._bets = []; // bets placed during the in-flight round

    this._ticker = null;
    this._bettingTimer = null;
    this._roundTimer = null;
  }

  // --- minimal EventEmitter surface ---
  on(event, fn) {
    const set = this._listeners.get(event) || new Set();
    set.add(fn);
    this._listeners.set(event, set);
    return this;
  }
  off(event, fn) {
    this._listeners.get(event)?.delete(fn);
    return this;
  }
  _fire(event, payload) {
    this._listeners.get(event)?.forEach((fn) => fn(payload));
  }

  // --- connection lifecycle ---
  connect() {
    if (this.connected) return this;
    // Simulate an async network connect so React has mounted and attached its
    // listeners before we replay the initial state.
    setTimeout(() => this._open(), 120);
    return this;
  }
  disconnect() {
    this.connected = false;
    clearInterval(this._ticker);
    clearTimeout(this._bettingTimer);
    clearTimeout(this._roundTimer);
    this._fire("disconnect", "io client disconnect");
    return this;
  }

  _open() {
    this.connected = true;
    this._fire("connect");

    if (this._history.length === 0) this._seedHistory();

    this._fire("balanceUpdate", { balance: this._balance });
    this._fire("historySync", this._history);

    this._startRound();
    this._ticker = setInterval(() => this._emitState(), 1000);
  }

  // --- round loop ---
  _timeLeft() {
    const elapsed = Date.now() - this._roundStart;
    const phaseEnd = this._phase === "betting" ? BETTING_MS : ROUND_MS;
    return Math.max(0, Math.ceil((phaseEnd - elapsed) / 1000));
  }
  _emitState() {
    this._fire("gameState", {
      roundId: this._roundId,
      phase: this._phase,
      timeLeft: this._timeLeft(),
    });
  }

  _startRound() {
    this._roundId += 1;
    this._phase = "betting";
    this._roundStart = Date.now();
    this._result = null;
    this._bets = [];

    this._bettingTimer = setTimeout(() => this._endBetting(), BETTING_MS);
    this._roundTimer = setTimeout(() => this._endRound(), ROUND_MS);
    this._emitState();
  }

  _endBetting() {
    const number = drawNumber();
    this._result = { roundId: this._roundId, number, colors: colorsForNumber(number) };
    this._phase = "result";

    this._fire("roundResult", this._result);
    this._settle();
    this._emitState();
  }

  _endRound() {
    if (this._result) {
      this._history.unshift({ ...this._result, time: Date.now() });
      if (this._history.length > HISTORY_LIMIT) this._history.length = HISTORY_LIMIT;
    }
    this._startRound();
  }

  // Credit winnings for any bets placed this round, then push the new balance.
  // Only emits when a bet was actually placed, so the win/loss toast (driven by
  // a balanceUpdate carrying `winnings`) appears only when the user played.
  _settle() {
    if (this._bets.length === 0) return;
    let winnings = 0;
    for (const bet of this._bets) {
      if (bet.color && this._result.colors.includes(bet.color)) {
        winnings += bet.amount * PAYOUTS[bet.color];
      } else if (bet.number !== null && bet.number === this._result.number) {
        winnings += bet.amount * PAYOUTS.number;
      }
    }
    if (winnings > 0) this._balance += winnings;
    this._fire("balanceUpdate", {
      balance: this._balance,
      roundId: this._result.roundId,
      winnings,
    });
  }

  _seedHistory() {
    const now = Date.now();
    for (let i = 0; i < 8; i++) {
      const number = drawNumber();
      this._history.push({
        roundId: -1 - i,
        number,
        colors: colorsForNumber(number),
        time: now - (i + 1) * ROUND_MS,
      });
    }
  }

  // --- outbound events (useGame only ever sends "placeBet") ---
  emit(event, payload, ack) {
    if (event === "placeBet") {
      const outcome = this._placeBet(payload);
      if (typeof ack === "function") ack(outcome);
    }
    return this;
  }

  _placeBet(payload) {
    if (this._phase !== "betting") {
      return { ok: false, reason: "Betting is closed for this round." };
    }
    const parsed = normalizeBet(payload);
    if (!parsed.ok) return parsed;

    const { color, number, amount } = parsed;
    if (amount > this._balance) {
      return { ok: false, reason: "Insufficient balance." };
    }

    this._balance -= amount;
    const bet = { roundId: this._roundId, color, number, amount };
    this._bets.push(bet);
    this._fire("balanceUpdate", { balance: this._balance });
    return { ok: true, bet, balance: this._balance };
  }
}

export const socket = new MockSocket();
socket.connect(); // auto-connect, mirroring the real client's autoConnect:true
