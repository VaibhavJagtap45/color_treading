export const COLOR_HEX = {
  red: "#ef4444",
  green: "#22c55e",
  violet: "#a855f7",
};

/** Solid background for one color, a diagonal split for two (e.g. 0, 5). */
export function colorBackground(colors = []) {
  const hexes = colors.map((c) => COLOR_HEX[c] || "#64748b");
  if (hexes.length <= 1) return hexes[0] || "#64748b";
  return `linear-gradient(135deg, ${hexes[0]} 0 50%, ${hexes[1]} 50% 100%)`;
}
