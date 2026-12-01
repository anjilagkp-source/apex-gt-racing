import type { MinimapBlip } from '../game/types';

interface MinimapProps {
  path: { x: number; z: number }[];
  blips: MinimapBlip[];
}

export function Minimap({ path, blips }: MinimapProps) {
  if (path.length === 0) return null;

  const pad = 12;
  const size = 120;
  const inner = size - pad * 2;

  const d = path
    .map((pt, idx) => {
      const x = pad + pt.x * inner;
      const y = pad + pt.z * inner;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-label="Track minimap"
      className="block"
    >
      <path d={d} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="6" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="rgba(244,244,245,0.65)" strokeWidth="2.2" strokeLinejoin="round" />
      {blips.map((b, i) => {
        const cx = pad + b.x * inner;
        const cy = pad + b.z * inner;
        return (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={b.isPlayer ? 4.5 : 3}
            fill={b.isPlayer ? '#f59e0b' : b.color}
            stroke={b.isPlayer ? '#ffffff' : '#09090b'}
            strokeWidth={b.isPlayer ? 1.6 : 1}
          />
        );
      })}
    </svg>
  );
}
