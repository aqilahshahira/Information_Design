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
const stroke = (count: number) => 1.2 + Math.min(4.8, count / 8);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** One item in the middle, the ingredients that make it on the left, what it feeds on the right. */
export function NetworkSvg({ ds, net, limit, onSelect }: Props) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const left = net.inflow.slice(0, limit);
  const right = net.outflow.slice(0, limit);
  const height = Math.max(left.length, right.length, 3) * 36 + 34;
  const cy = height / 2 - 4;
  const place = (arr: [number, number][], x: number) =>
    arr.map(([item, count], n) => ({
      item,
      count,
      x,
      y: arr.length === 1 ? cy : 22 + n * ((height - 56) / (arr.length - 1)),
    }));
  const L = place(left, -155);
  const R = place(right, 815);
  const targetItem = ds.items[net.target];
  const target = targetItem.en;
  const pillWidth = Math.max(88, Math.min(250, target.length * 7.8 + 26));

  const node = (p: (typeof L)[number], side: -1 | 1) => {
    const keyId = `${side}-${p.item}`;
    const isHovered = hoveredKey === keyId;
    const isDimmed = hoveredKey !== null && !isHovered;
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
        key={keyId}
        style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
        opacity={isDimmed ? 0.32 : 1}
        tabIndex={0}
        role="button"
        aria-label={`${item.en}, ${p.count} recipes`}
        onClick={press}
        onKeyDown={key}
        onMouseEnter={() => setHoveredKey(keyId)}
        onMouseLeave={() => setHoveredKey(null)}
        onFocus={() => setHoveredKey(keyId)}
        onBlur={() => setHoveredKey(null)}
      >
        <title>{`${item.en} · ${p.count} recipes`}</title>
        {isHovered && <circle cx={p.x} cy={p.y} r={17} fill="var(--blue)" fillOpacity={0.14} />}
        {item.icon ? (
          <image href={item.icon} x={p.x - 13} y={p.y - 13} width={26} height={26} />
        ) : (
          <circle cx={p.x} cy={p.y} r={11} fill={isHovered ? 'var(--blue)' : 'var(--bar)'} />
        )}
        <text
          x={side < 0 ? p.x - 19 : p.x + 19}
          y={p.y + 4}
          textAnchor={side < 0 ? 'end' : 'start'}
          style={{
            fontWeight: isHovered ? 700 : 500,
            fill: isHovered ? 'var(--ink)' : 'var(--body)',
          }}
        >
          {`${clip(item.en, 20)} (${p.count})`}
        </text>
      </g>
    );
  };

  return (
    <svg
      viewBox={`-355 0 1370 ${height}`}
      style={{ minWidth: 660, width: '100%', height }}
      role="img"
      aria-label={`${target} dependency network`}
    >
      {L.map((p) => {
        const keyId = `-1-${p.item}`;
        const active = hoveredKey === keyId;
        const dimmed = hoveredKey !== null && !active;
        return (
          <line
            key={`l${p.item}`}
            x1={p.x}
            y1={p.y}
            x2={CENTER_X}
            y2={cy}
            stroke={active ? 'var(--blue)' : 'var(--bar)'}
            strokeOpacity={dimmed ? 0.16 : active ? 0.95 : 0.55}
            strokeWidth={active ? stroke(p.count) + 1.2 : stroke(p.count)}
          />
        );
      })}
      {R.map((p) => {
        const keyId = `1-${p.item}`;
        const active = hoveredKey === keyId;
        const dimmed = hoveredKey !== null && !active;
        return (
          <line
            key={`r${p.item}`}
            x1={CENTER_X}
            y1={cy}
            x2={p.x}
            y2={p.y}
            stroke={active ? 'var(--acc)' : 'var(--bar)'}
            strokeOpacity={dimmed ? 0.16 : active ? 0.95 : 0.55}
            strokeWidth={active ? stroke(p.count) + 1.2 : stroke(p.count)}
          />
        );
      })}

      {/* Center Target Node */}
      <circle cx={CENTER_X} cy={cy} r={34} fill="var(--sel)" fillOpacity={0.08} />
      <circle cx={CENTER_X} cy={cy} r={26} fill="var(--sel)" />
      {targetItem.icon ? (
        <image href={targetItem.icon} x={CENTER_X - 15} y={cy - 15} width={30} height={30} />
      ) : (
        <circle cx={CENTER_X} cy={cy} r={6} fill="var(--selink)" />
      )}

      {/* Full Target Name Pill Below Center Node */}
      <rect
        x={CENTER_X - pillWidth / 2}
        y={cy + 32}
        width={pillWidth}
        height={24}
        rx={12}
        fill="var(--card)"
        stroke="var(--line-strong)"
        strokeWidth={1.2}
      />
      <text
        x={CENTER_X}
        y={cy + 48}
        textAnchor="middle"
        style={{ fill: 'var(--ink)', stroke: 'none', fontWeight: 700, fontSize: 12.5 }}
      >
        {target}
      </text>

      {L.map((p) => node(p, -1))}
      {R.map((p) => node(p, 1))}
    </svg>
  );
}