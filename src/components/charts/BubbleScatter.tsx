import type { KeyboardEvent } from 'react';
import type { EquipmentGroup } from '../../lib/equipment';

interface Props {
  groups: EquipmentGroup[];
  selectedKey: string | null;
  /** equipment whose crafting route includes the item selected elsewhere */
  linked?: Set<number>;
  /** every equipment bubble, drawn faint behind the matching ones so the axes stay fixed */
  baseline?: EquipmentGroup[];
  onSelect: (group: EquipmentGroup) => void;
}

const W = 560;
const H = 420;
const M = { l: 58, r: 16, t: 16, b: 48 };

/**
 * Each bubble is a set of equipment with the same crafting steps (x) and starting materials (y).
 * Bubble area shows how many equipment items share that position.
 */
export function BubbleScatter({ groups, selectedKey, linked, baseline, onSelect }: Props) {
  const ref = baseline?.length ? baseline : groups;
  if (!ref.length) return null;
  const steps = ref.map((g) => g.steps);
  const starts = ref.map((g) => g.start);
  const x0 = Math.min(...steps) - 0.6;
  const x1 = Math.max(...steps) + 0.6;
  const yMax = Math.max(...starts) + 1;
  const maxCount = Math.max(...ref.map((g) => g.items.length));
  const px = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r);
  const py = (v: number) => H - M.b - (v / yMax) * (H - M.t - M.b);
  const radius = (n: number) => 5 + 17 * Math.sqrt(n / maxCount);
  const xTicks = Array.from({ length: Math.max(...steps) - Math.min(...steps) + 1 }, (_, i) => Math.min(...steps) + i);
  const yStep = yMax > 12 ? 4 : 2;
  const yTicks = Array.from({ length: Math.floor(yMax / yStep) + 1 }, (_, i) => i * yStep);
  const ordered = [...groups].sort((a, b) => (a.key === selectedKey ? 1 : b.key === selectedKey ? -1 : b.items.length - a.items.length));
  const total = groups.reduce((a, g) => a + g.items.length, 0);

  const key = (g: EquipmentGroup) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(g);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', maxWidth: 'none' }}
      role="group"
      aria-label={`Bubble scatter of ${total} equipment items by crafting steps and starting materials`}
    >
      {yTicks.map((t) => (
        <g key={`y${t}`}>
          <line x1={M.l} x2={W - M.r} y1={py(t)} y2={py(t)} stroke="var(--line)" strokeWidth={t === 0 ? 1.5 : 0.6} />
          <text x={M.l - 8} y={py(t) + 4} textAnchor="end" style={{ stroke: 'none' }}>
            {t}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <g key={`x${t}`}>
          <line x1={px(t)} x2={px(t)} y1={M.t} y2={H - M.b} stroke="var(--line)" strokeWidth={0.6} strokeDasharray="2 4" />
          <text x={px(t)} y={H - M.b + 16} textAnchor="middle" style={{ stroke: 'none' }}>
            {t}
          </text>
        </g>
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 8} textAnchor="middle" style={{ stroke: 'none', fontWeight: 700 }}>
        Crafting steps (longest chain) →
      </text>
      <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" style={{ stroke: 'none', fontWeight: 700 }}>
        Starting materials →
      </text>
      <text x={W - M.r - 4} y={M.t + 12} textAnchor="end" style={{ stroke: 'none', fill: 'var(--sub)' }}>
        ↗ more steps and more starting materials
      </text>
      {baseline?.map((g) => (
        <circle
          key={`b${g.key}`}
          cx={px(g.steps)}
          cy={py(g.start)}
          r={radius(g.items.length)}
          fill="var(--bar)"
          fillOpacity={0.18}
          stroke="var(--bar)"
          strokeOpacity={0.4}
          style={{ pointerEvents: 'none' }}
        />
      ))}
      {ordered.map((g) => {
        const sel = g.key === selectedKey;
        const r = radius(g.items.length);
        const hit = linked ? g.items.filter((k) => linked.has(k)).length : 0;
        const label = `${g.items.length} equipment items · ${g.steps} steps · ${g.start} starting materials${hit ? ` · ${hit} use the selected item` : ''}`;
        return (
          <g
            key={g.key}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={sel}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(g)}
            onKeyDown={key(g)}
          >
            <title>{label}</title>
            <circle
              cx={px(g.steps)}
              cy={py(g.start)}
              r={r}
              fill="var(--blue)"
              fillOpacity={sel ? 0.9 : 0.5}
              stroke={sel ? 'var(--acc)' : 'var(--blue)'}
              strokeWidth={sel ? 3.5 : 1}
            />
            {hit > 0 && (
              <circle cx={px(g.steps)} cy={py(g.start)} r={r + 4} fill="none" stroke="var(--org-c)" strokeWidth={2.5} strokeDasharray="3 2" />
            )}
            {r >= 12 && (
              <text x={px(g.steps)} y={py(g.start) + 4} textAnchor="middle" style={{ fontWeight: 700 }}>
                {g.items.length}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
