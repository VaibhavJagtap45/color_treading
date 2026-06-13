import { io } from "socket.io-client";

// Do NOT auto-connect: the auth layer sets socket.auth = { token } and calls
// socket.connect() after login. Vite proxies /socket.io to the server in dev.
export const socket = io({
  autoConnect: false,
});
