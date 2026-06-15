import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { socket } from "../socket";

const AuthContext = createContext(null);
const TOKEN_KEY = "colorgame_token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  const connectSocket = useCallback((t) => {
    socket.auth = { token: t };
    if (!socket.connected) socket.connect();
  }, []);

  const applyAuth = useCallback(
    (t, u) => {
      localStorage.setItem(TOKEN_KEY, t);
      setToken(t);
      setUser(u);
      connectSocket(t);
    },
    [connectSocket]
  );

  const logout = useCallback(() => {
    // Best-effort server-side revocation; clear the client either way.
    if (token) api.logout(token).catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    socket.disconnect();
  }, [token]);

  // Validate a persisted token on first load.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const { user: u } = await api.me(token);
        if (cancelled) return;
        setUser(u);
        connectSocket(token);
      } catch {
        if (!cancelled) logout();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If the server rejects the socket handshake (bad/expired token), sign out.
  useEffect(() => {
    const onError = (err) => {
      if (/auth|token/i.test(err.message)) logout();
    };
    socket.on("connect_error", onError);
    return () => socket.off("connect_error", onError);
  }, [logout]);

  const login = useCallback(
    async (username, password) => {
      const { token: t, user: u } = await api.login(username, password);
      applyAuth(t, u);
    },
    [applyAuth]
  );

  const register = useCallback(
    async (username, password) => {
      const { token: t, user: u } = await api.register(username, password);
      applyAuth(t, u);
    },
    [applyAuth]
  );

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
