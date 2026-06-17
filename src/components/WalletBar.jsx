/** Top bar: wallet balance and connection state. */
export default function WalletBar({ balance, connected }) {
  return (
    <header className="wallet">
      <div className="wallet__brand">
        🎨 <span className="wallet__user">Color Game</span>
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
      </div>
    </header>
  );
}
