// Real Socket.IO connection to the backend.
//
// The server runs the authoritative round loop and the persistent guest wallet;
// this client just subscribes to its events (gameState, roundResult,
// balanceUpdate, historySync) and emits "placeBet". No auth/token is sent — the
// server backs every connection with the shared guest wallet.
//
// The backend origin comes from VITE_API_URL (e.g. the deployed Render backend).
// When it's empty, the URL stays relative and the Vite dev proxy
// (see vite.config.js) forwards /socket.io to a local server on :4000.
import { io } from "socket.io-client";

const URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const socket = io(URL, {
  autoConnect: true,
  withCredentials: true,
});
