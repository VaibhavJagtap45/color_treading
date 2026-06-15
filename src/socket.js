import { io } from "socket.io-client";

// Connect to VITE_API_URL when set (e.g. the deployed Render backend); when
// empty, connect to the same origin so the Vite dev proxy forwards /socket.io
// to a local server.
const API_BASE = import.meta.env.VITE_API_URL ?? "";

// Do NOT auto-connect: the auth layer sets socket.auth = { token } and calls
// socket.connect() after login.
export const socket = io(API_BASE, {
  autoConnect: false,
});
