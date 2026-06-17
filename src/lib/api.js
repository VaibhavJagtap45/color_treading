// Base URL of the backend. When VITE_API_URL is set (e.g. the deployed Render
// backend) calls go straight there; when empty, paths stay relative and the
// Vite dev proxy forwards /api to a local server. A trailing slash is trimmed
// so VITE_API_URL with or without one both produce ".../api/...".
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

// Thin REST helper. No auth: the API is open and serves the shared guest wallet.
async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth removed — the wallet endpoint serves the shared guest balance/ledger.
  wallet: () => request("/wallet"),
};
