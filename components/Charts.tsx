// Simple charts drawn on the server (no chart library needed).
export type Bar = { label: string; v: number; note?: string; mark?: number };
export function Bars({ rows, fmt }: { rows: Bar[]; fmt: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.v, r.mark || 0)));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <span className="bar-l">{r.label}{r.note && <small> {r.note}</small>}</span>
          <div className="bar-t" role="img" aria-label={`${r.label}: ${fmt(r.v)}`}>
            <div className="bar-f" style={{ width: `${(r.v / max) * 100}%` }} />
            {r.mark ? <div className="bar-m" style={{ left: `${(r.mark / max) * 100}%` }} title={`Budget ${fmt(r.mark)}`} /> : null}
          </div>
          <b className="bar-v">{fmt(r.v)}</b>
        </div>))}
    </div>
  );
}
export type Col = { label: string; v: number; est?: boolean; demo?: boolean };
export function Columns({ pts, fmt, unit }: { pts: Col[]; fmt: (n: number) => string; unit?: string }) {
  const W = 360, H = 170, top = 22, base = H - 28, max = Math.max(1, ...pts.map((p) => p.v)), bw = Math.min(40, (W - 20) / pts.length - 10), step = (W - 20) / pts.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cols-svg" role="img" aria-label={`Trend ${unit || ''}: ${pts.map((p) => `${p.label} ${fmt(p.v)}`).join(', ')}`}>
      <line x1="10" x2={W - 10} y1={base} y2={base} stroke="var(--line)" />
      {pts.map((p, i) => {
        const h = ((base - top) * p.v) / max, x = 10 + step * i + (step - bw) / 2;
        return (
          <g key={p.label}>
            <rect x={x} y={base - h} width={bw} height={Math.max(h, 1)} rx="2" className={p.est ? 'col est' : 'col'} />
            <text x={x + bw / 2} y={base - h - 5} textAnchor="middle" className="col-v">{fmt(p.v)}</text>
            <text x={x + bw / 2} y={H - 10} textAnchor="middle" className="col-l">{p.label}</text>
          </g>);
      })}
    </svg>
  );
}
