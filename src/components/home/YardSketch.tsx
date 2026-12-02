/**
 * A drawn stand in for a yard photo and its three concept pictures, used only
 * on the homepage example. Same wall, door, step and fence in every frame, so
 * it reads the way real concepts do: one yard, one viewpoint, different work.
 */
export type Sketch = "photo" | "simple" | "standard" | "premium";

const PAVER = { simple: "#bdb9b0", standard: "#c9a98a", premium: "#b9ad97" };

export function YardSketch({ kind, title }: { kind: Sketch; title: string }) {
  // Ground plane: a trapezoid seen from the back door.
  const ground = "M8 62 L152 62 L160 100 L0 100 Z";
  return (
    <svg viewBox="0 0 160 100" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="62" fill="#d9d4c7" />
      {/* house wall, siding lines, window and door */}
      <rect x="0" y="0" width="160" height="40" fill="#e9e4d8" />
      {[8, 16, 24, 32].map((y) => <line key={y} x1="0" x2="160" y1={y} y2={y} stroke="#d6d0c1" strokeWidth="0.6" />)}
      <rect x="20" y="8" width="26" height="18" fill="#9fb3bf" stroke="#7d7768" strokeWidth="1" />
      <rect x="96" y="6" width="18" height="34" fill="#6f5a45" />
      <rect x="92" y="40" width="26" height="5" fill="#a39d90" />
      {/* fence */}
      <rect x="128" y="34" width="32" height="28" fill="#b8946a" />
      {[132, 138, 144, 150, 156].map((x) => <line key={x} x1={x} x2={x} y1="34" y2="62" stroke="#9a7a55" strokeWidth="0.8" />)}
      <path d={ground} fill="#8c7a5b" />
      {kind === "photo" && (
        <g>
          {/* bare soil, broken pavers and weeds */}
          <path d="M30 66 L120 66 L128 92 L20 92 Z" fill="#7a6648" />
          <rect x="40" y="70" width="10" height="7" fill="#a5937a" transform="rotate(-6 45 73)" />
          <rect x="70" y="78" width="11" height="7" fill="#a5937a" transform="rotate(8 75 81)" />
          {[[34, 88], [58, 70], [96, 84], [112, 72], [84, 90]].map(([x, y]) => (
            <path key={`${x}${y}`} d={`M${x} ${y} l-2 -5 M${x} ${y} l0 -6 M${x} ${y} l2 -5`} stroke="#5f7d3a" strokeWidth="1.1" />
          ))}
        </g>
      )}
      {kind !== "photo" && (
        <g>
          <path d="M28 64 L124 64 L132 94 L18 94 Z" fill={PAVER[kind]} />
          {kind === "premium" ? (
            // irregular flagstone joints
            <path d="M40 64 L36 76 L22 80 M36 76 L58 80 L62 94 M58 80 L74 70 L72 64 M74 70 L96 76 L98 94 M96 76 L112 68 L110 64 M112 68 L126 80 M60 64 L56 72" stroke="#8f8571" strokeWidth="0.9" fill="none" />
          ) : (
            [70, 76, 82, 88].map((y) => <line key={y} x1={28 - (y - 64) / 3} x2={124 + (y - 64) / 3.7} y1={y} y2={y} stroke="#9e988b" strokeWidth="0.5" />)
          )}
          {kind !== "premium" && [40, 56, 72, 88, 104, 120].map((x) => <line key={x} x1={x} x2={x + (x - 76) * 0.18} y1="64" y2="94" stroke="#9e988b" strokeWidth="0.5" />)}
          {kind !== "simple" && <path d="M28 64 L124 64 L132 94 L18 94 Z" fill="none" stroke="#7d6a55" strokeWidth="2.2" />}
          {kind === "premium" && (
            <g>
              {/* planting bed along the fence and two path lights */}
              <path d="M134 64 L156 64 L160 100 L140 100 Z" fill="#5d4a35" />
              {[[142, 72, 5], [150, 84, 6], [146, 94, 4.5]].map(([x, y, r]) => <circle key={`${x}`} cx={x} cy={y} r={r} fill="#4f7a3d" />)}
              {[[24, 86], [128, 86]].map(([x, y]) => (
                <g key={x}><rect x={x - 0.8} y={y - 8} width="1.6" height="8" fill="#3b3b38" /><circle cx={x} cy={y - 9} r="2" fill="#f2d58a" /></g>
              ))}
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
