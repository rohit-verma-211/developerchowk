import { useMemo } from 'react';
import { qrMatrix } from '../utils/qr.js';

export default function QR({ text, size = 210, label }) {
  const m = useMemo(() => qrMatrix(text), [text]);
  const d = m.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg className="qr" role="img" aria-label={label} width={size} height={size} viewBox={`-4 -4 ${m.length + 8} ${m.length + 8}`} shapeRendering="crispEdges">
      <path d={d} fill="#000" />
    </svg>
  );
}
