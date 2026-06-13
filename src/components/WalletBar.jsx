import { useAuth } from "../context/AuthContext";

/** Top bar: signed-in user, wallet balance, connection state, logout. */
export default function WalletBar({ balance, connected }) {
  const { user, logout } = useAuth();

  return (
    <header className="wallet">
      <div className="wallet__brand">
        🎨 <span className="wallet__user">{user?.username}</span>
      </div>

      <div className="wallet__balance" title="Wallet balance">
        <span className="wallet__coin">🪙</span>
        <span className="wallet__amount">
          {balance == null ? "—" : balance.toLocaleString()}
        </span>
      </div>

      <div className="wallet__right">
        <span className={`wallet__status ${connected ? "is-on" : "is-off"}`}>
          {connected ? "live" : "offline"}
        </span>
        <button className="wallet__logout" onClick={logout} title="Log out">
          Log out
        </button>
      </div>
    </header>
  );
}
