import { useMemo } from 'react';
import { formatShort } from '@/utils/date';

/** Graphiques SVG sans dépendance : fonctionnent entièrement hors ligne. */

interface Pt { label: string; value: number }

export function LineChart({ points, max, min = 0, height = 140, color = 'rgb(var(--brand))', unit = '', ariaLabel = 'Courbe de progression', refLine }: {
  points: Pt[]; max?: number; min?: number; height?: number; color?: string; unit?: string; ariaLabel?: string; refLine?: { value: number; label: string };
}) {
  const W = 320;
  const pad = { l: 30, r: 10, t: 10, b: 22 };
  const hi = max ?? Math.max(1, ...points.map((p) => p.value), refLine?.value ?? 0);
  const lo = Math.min(min, ...points.map((p) => p.value));
  const range = hi - lo || 1;
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (points.length - 1));
  const y = (v: number) => pad.t + (1 - (v - lo) / range) * (height - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [lo, lo + range / 2, hi];
  if (!points.length) return <p className="text-sm text-mute py-6 text-center">Pas encore de données pour tracer la courbe.</p>;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={ariaLabel}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" strokeWidth="1" />
          <text x={pad.l - 4} y={y(t) + 4} textAnchor="end" fontSize="10" fill="rgb(var(--mute))">{Math.round(t)}</text>
        </g>
      ))}
      {refLine && (
        <g>
          <line x1={pad.l} x2={W - pad.r} y1={y(refLine.value)} y2={y(refLine.value)} stroke="rgb(var(--warn))" strokeDasharray="4 3" />
          <text x={W - pad.r} y={y(refLine.value) - 3} textAnchor="end" fontSize="10" fill="rgb(var(--warn))">{refLine.label}</text>
        </g>
      )}
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i}>
          <rect x={x(i) - 3.5} y={y(p.value) - 3.5} width="7" height="7" fill={color} />
          <title>{`${p.label} : ${Math.round(p.value * 10) / 10}${unit}`}</title>
        </g>
      ))}
      <text x={pad.l} y={height - 6} fontSize="10" fill="rgb(var(--mute))">{points[0].label}</text>
      {points.length > 1 && <text x={W - pad.r} y={height - 6} textAnchor="end" fontSize="10" fill="rgb(var(--mute))">{points[points.length - 1].label}</text>}
    </svg>
  );
}

export const dateLabel = (d: string) => formatShort(d);

export function BarChart({ bars, height = 140, color = 'rgb(var(--brand))', ariaLabel = 'Histogramme', unit = '' }: {
  bars: { label: string; value: number; color?: string }[]; height?: number; color?: string; ariaLabel?: string; unit?: string;
}) {
  const W = 320;
  const pad = { l: 8, r: 8, t: 14, b: 22 };
  const hi = Math.max(1, ...bars.map((b) => b.value));
  const bw = (W - pad.l - pad.r) / Math.max(1, bars.length);
  if (!bars.length) return <p className="text-sm text-mute py-6 text-center">Pas de données.</p>;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={ariaLabel}>
      <line x1={pad.l} x2={W - pad.r} y1={height - pad.b} y2={height - pad.b} stroke="rgb(var(--line))" />
      {bars.map((b, i) => {
        const h = (b.value / hi) * (height - pad.t - pad.b);
        const x = pad.l + i * bw + bw * 0.15;
        return (
          <g key={i}>
            <rect x={x} y={height - pad.b - h} width={bw * 0.7} height={Math.max(h, b.value > 0 ? 1 : 0)} fill={b.color ?? color}><title>{`${b.label} : ${b.value}${unit}`}</title></rect>
            {b.value > 0 && <text x={x + bw * 0.35} y={height - pad.b - h - 3} textAnchor="middle" fontSize="9" fill="rgb(var(--mute))">{b.value}</text>}
            <text x={x + bw * 0.35} y={height - 7} textAnchor="middle" fontSize="9" fill="rgb(var(--mute))">{b.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Anneau de progression (cercle) — forme géométrique de base. */
export function Ring({ value, size = 84, stroke = 10, label, color = 'rgb(var(--brand))' }: { value: number; size?: number; stroke?: number; label?: string; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label ?? 'Progression'} : ${Math.round(v)} %`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-extrabold" style={{ fontSize: size / 4.2 }}>{Math.round(v)}%</div>
    </div>
  );
}

/** Répartition en barre segmentée (finances, révisions). */
export function Breakdown({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return <p className="text-sm text-mute">Aucune dépense ce mois-ci.</p>;
  return (
    <div>
      <div className="flex h-4 rounded-[2px] overflow-hidden" role="img" aria-label="Répartition">
        {items.filter((i) => i.value > 0).map((i) => <div key={i.label} style={{ width: `${(i.value / total) * 100}%`, background: i.color }} title={`${i.label} : ${i.value}`} />)}
      </div>
      <ul className="mt-3 space-y-1">
        {items.filter((i) => i.value > 0).map((i) => (
          <li key={i.label} className="flex items-center gap-2 text-sm">
            <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: i.color }} />
            <span className="grow">{i.label}</span>
            <span className="font-semibold">{Math.round((i.value / total) * 100)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Mini-calendrier de chaleur : un carré par jour. */
export function Heatmap({ days, values, color = 'rgb(var(--brand))' }: { days: string[]; values: Record<string, number>; color?: string }) {
  const max = Math.max(1, ...Object.values(values));
  return (
    <div className="flex flex-wrap gap-[3px]" role="img" aria-label="Activité par jour">
      {days.map((d) => {
        const v = values[d] ?? 0;
        return <div key={d} title={`${d} : ${v}`} className="w-4 h-4 rounded-[2px] border border-line" style={{ background: v ? color : 'transparent', opacity: v ? 0.25 + 0.75 * (v / max) : 1 }} />;
      })}
    </div>
  );
}

/** Graphe de relations (nœuds disposés en cercle) pour le Knowledge Hub. */
export function NetworkGraph({ nodes, edges, onSelect }: { nodes: { id: string; title: string; favorite?: boolean }[]; edges: { from: string; to: string }[]; onSelect?: (id: string) => void }) {
  const size = 320;
  const pos = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    const r = nodes.length <= 1 ? 0 : size / 2 - 46;
    nodes.forEach((n, i) => {
      const a = (2 * Math.PI * i) / Math.max(1, nodes.length) - Math.PI / 2;
      m.set(n.id, { x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a) });
    });
    return m;
  }, [nodes]);
  const degree = (id: string) => edges.filter((e) => e.from === id || e.to === id).length;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-md mx-auto" role="img" aria-label="Graphique des relations entre notes">
      {edges.map((e, i) => {
        const a = pos.get(e.from), b = pos.get(e.to);
        return a && b ? <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgb(var(--brand))" strokeOpacity=".5" strokeWidth="1.5" /> : null;
      })}
      {nodes.map((n) => {
        const p = pos.get(n.id)!;
        const s = 8 + Math.min(6, degree(n.id) * 2);
        return (
          <g key={n.id} onClick={() => onSelect?.(n.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
            <rect x={p.x - s / 2} y={p.y - s / 2} width={s} height={s} fill={n.favorite ? 'rgb(var(--warn))' : 'rgb(var(--brand))'} transform={`rotate(45 ${p.x} ${p.y})`} />
            <text x={p.x} y={p.y + s + 8} textAnchor="middle" fontSize="9" fill="rgb(var(--ink))">{n.title.length > 16 ? n.title.slice(0, 15) + '…' : n.title}</text>
            <title>{n.title}</title>
          </g>
        );
      })}
    </svg>
  );
}
