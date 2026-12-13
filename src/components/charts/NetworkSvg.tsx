import { useState, type KeyboardEvent } from 'react';
import type { NetworkData } from '../../lib/network';
import type { Dataset } from '../../types';

interface Props {
  ds: Dataset;
  net: NetworkData;
  limit: number;
  onSelect: (item: number) => void;
}

const CENTER_X = 330;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const stroke = (count: number) => 1 + Math.min(5, count / 8);

/** One item in the middle, the ingredients that make it on the left, what it feeds on the right. */
export function NetworkSvg({ ds, net, limit, onSelect }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const left = net.inflow.slice(0, limit);
  const right = net.outflow.slice(0, limit);
  const TOP = 34;
  const height = Math.max(left.length, right.length, 3) * 30 + 20;
  const cy = height / 2;
  const place = (arr: [number, number][], x: number) =>
    arr.map(([item, count], n) => ({
      item,
      count,
      x,
      y: arr.length === 1 ? cy : 20 + n * ((height - 40) / (arr.length - 1)),
    }));
  const L = place(left, -170);
  const R = place(right, 830);
  const target = ds.items[net.target].en;

  const node = (p: (typeof L)[number], side: -1 | 1) => {
    const item = ds.items[p.item];
    const press = () => onSelect(p.item);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        press();
      }
    };
    return (
      <g
        key={`${side}-${p.item}`}
        style={{ cursor: 'pointer' }}
        tabIndex={0}
        role="button"
        aria-label={`${item.en}, ${p.count} recipes`}
        onClick={press}
        onKeyDown={key}
        onMouseEnter={() => setHover(p.item)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(p.item)}
        onBlur={() => setHover(null)}
      >
        <title>{`${item.en} · ${p.count} recipes`}</title>
        {item.icon ? (
          <image href={item.icon} x={p.x - 13} y={p.y - 13} width={26} height={26} />
        ) : (
          <circle cx={p.x} cy={p.y} r={11} fill="var(--bar)" />
        )}
        <text x={side < 0 ? p.x - 19 : p.x + 19} y={p.y + 4} textAnchor={side < 0 ? 'end' : 'start'}>
          {`${clip(item.en, 20)} (${p.count})`}
        </text>
      </g>
    );
  };

  return (
    <svg
      viewBox={`-440 0 1430 ${height + TOP}`}
      style={{ minWidth: 660, width: '100%', height: height + TOP }}
      role="img"
      aria-label={`${target} dependency network`}
    >
      <text x={-170} y={16} textAnchor="middle" style={{ fontWeight: 700, fill: 'var(--ink)' }}>
        ◀ Made from
      </text>
      <text x={830} y={16} textAnchor="middle" style={{ fontWeight: 700, fill: 'var(--ink)' }}>
        Used to make ▶
      </text>
      <g transform={`translate(0 ${TOP})`}>
      {left.length === 0 && (
        <text x={-170} y={cy + 4} textAnchor="middle" style={{ fill: 'var(--sub)' }}>
          nothing: a raw material
        </text>
      )}
      {right.length === 0 && (
        <text x={830} y={cy + 4} textAnchor="middle" style={{ fill: 'var(--sub)' }}>
          not used in any recipe
        </text>
      )}
      {L.map((p) => (
        <line key={`l${p.item}`} x1={p.x} y1={p.y} x2={CENTER_X} y2={cy} className="nlink" stroke={hover === p.item ? 'var(--blue)' : 'var(--bar)'} strokeOpacity={hover === p.item ? 1 : 0.6} strokeWidth={stroke(p.count) + (hover === p.item ? 1.5 : 0)} />
      ))}
      {R.map((p) => (
        <line key={`r${p.item}`} x1={CENTER_X} y1={cy} x2={p.x} y2={p.y} className="nlink" stroke={hover === p.item ? 'var(--blue)' : 'var(--bar)'} strokeOpacity={hover === p.item ? 1 : 0.6} strokeWidth={stroke(p.count) + (hover === p.item ? 1.5 : 0)} />
      ))}
      <rect x={CENTER_X - 78} y={cy - 17} width={156} height={34} rx={17} fill="var(--sel)" />
      <text x={CENTER_X} y={cy + 4} textAnchor="middle" style={{ fill: 'var(--selink)', stroke: 'none', fontWeight: 700 }}>
        {clip(target, 17)}
      </text>
      {L.map((p) => node(p, -1))}
      {R.map((p) => node(p, 1))}
      </g>
    </svg>
  );
}
