/** Transient win/loss notification. Click to dismiss. */
export default function Toast({ type, text, onClose }) {
  return (
    <div className={`toast toast--${type}`} role="alert" onClick={onClose}>
      {type === "win" ? "🎉 " : "🍀 "}
      {text}
    </div>
  );
}
