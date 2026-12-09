import { useMemo, useState } from 'react';
import { filterRecipes, involvesItem } from '../lib/select';
import type { Dataset, UiState } from '../types';
import { Panel } from './Panel';

// Harmonized Qualitative Palette aligned with AKKADIA Design System
const FAC_COLORS = ['#2563EB', '#E86A33', '#1F6E58', '#7C3AED', '#CA8A04', '#DB2777', '#64748B'];
const W = 640;
const H = 200;

interface Props {
  ds: Dataset;
  ui: UiState;
  onCell: (facility: number, level: number) => void;
}

/** How deep is the content? Items made by the filtered recipes, grouped by crafting steps on their easiest route. */
function DepthPanel({ ds, ui }: Pick<Props, 'ds' | 'ui'>) {
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);
  const { bins, total, median, deepest } = useMemo(() => {
    const recipes = filterRecipes(ds.recipes, ui).filter((r) => involvesItem(r, ui.item));
    const made = new Set<number>();
    for (const r of recipes) for (const o of r.outputs) if (ds.depth.has(o)) made.add(o);
    const steps = [...made].map((i) => ds.depth.get(i)![0]).sort((a, b) => a - b);
    const max = Math.max(8, ...steps);
    const bins = Array.from({ length: max }, (_, i) => steps.filter((s) => s === i + 1).length);
    return {
      bins,
      total: steps.length,
      median: steps.length ? steps[Math.floor(steps.length / 2)] : 0,
      deepest: steps[steps.length - 1] ?? 0,
    };
  }, [ds, ui.facility, ui.level, ui.item]);

  const selDepth = ui.item !== null ? ds.depth.get(ui.item)?.[0] : undefined;
  const top = Math.max(1, ...bins);
  const pad = { l: 42, r: 12, t: 20, b: 36 };
  const bw = (W - pad.l - pad.r) / bins.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);

  return (
    <Panel
      id="pG"
      title="Crafting depth"
      why="How many crafting steps items need on their easiest route. Follows the facility, level and item filters."
    >
      <div className="sub" style={{ marginBottom: 4 }}>
        <b>{total.toLocaleString()}</b> items · median <b>{median}</b> steps · deepest <b>{deepest}</b>
        {selDepth !== undefined && (
          <>
            {' '}
            · <b style={{ color: 'var(--org-c)' }}>{ds.items[ui.item!].en}</b>: {selDepth} steps
          </>
        )}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mini"
        role="img"
        aria-label="Items by crafting steps"
        preserveAspectRatio="xMidYMid meet"
      >
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(top * t)}
              y2={y(top * t)}
              stroke="var(--line)"
              strokeDasharray={t === 0 ? undefined : '3 3'}
              strokeWidth={1}
            />
            <text x={pad.l - 8} y={y(top * t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 12, stroke: 'none' }}>
              {Math.round(top * t)}
            </text>
          </g>
        ))}
        {bins.map((v, i) => {
          const sel = selDepth === i + 1;
          const isHov = hoveredBin === i;
          const dimmed = hoveredBin !== null && !isHov;
          const x = pad.l + i * bw + 6;
          const barW = Math.max(8, bw - 12);
          const barH = Math.max(0, H - pad.b - y(v));
          return (
            <g
              key={i}
              style={{ cursor: 'default', transition: 'opacity 140ms ease' }}
              opacity={dimmed ? 0.45 : 1}
              onMouseEnter={() => setHoveredBin(i)}
              onMouseLeave={() => setHoveredBin(null)}
            >
              <title>{`${i + 1} steps: ${v} items (${total ? Math.round((v / total) * 100) : 0}%)`}</title>
              <rect
                x={x}
                y={y(v)}
                width={barW}
                height={barH}
                rx={4}
                fill={sel ? 'var(--org-c)' : isHov ? '#1d4ed8' : 'var(--blue)'}
              />
              {v > 0 && (
                <text
                  x={x + barW / 2}
                  y={y(v) - 5}
                  textAnchor="middle"
                  style={{ fontSize: 12, fontWeight: isHov || sel ? 700 : 500, fill: 'var(--ink)', stroke: 'none' }}
                >
                  {v}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={H - pad.b + 16}
                textAnchor="middle"
                style={{ fontSize: 12.5, fontWeight: isHov || sel ? 700 : 500, fill: isHov || sel ? 'var(--ink)' : 'var(--body)', stroke: 'none' }}
              >
                {i + 1}
              </text>
            </g>
          );
        })}
        <text x={(W + pad.l) / 2} y={H - 3} textAnchor="middle" style={{ fill: 'var(--sub)', fontSize: 12, stroke: 'none' }}>
          crafting steps on the easiest route
        </text>
      </svg>
    </Panel>
  );
}

/** When does each facility's content unlock? Cumulative share of recipes available by level. */
function UnlockPanel({ ds, ui, onCell }: Props) {
  const [hoveredFac, setHoveredFac] = useState<number | null>(null);
  const [hoveredPt, setHoveredPt] = useState<{
    fi: number;
    name: string;
    level: number;
    pct: number;
    n: number;
    cx: number;
    cy: number;
  } | null>(null);

  const rows = useMemo(() => {
    const recipes = ds.recipes.filter((r) => involvesItem(r, ui.item));
    return ds.facilities
      .map((f, fi) => {
        const mine = recipes.filter((r) => r.facility === fi);
        const counts = [1, 2, 3, 4, 5].map((l) => mine.filter((r) => r.level === l).length);
        let run = 0;
        const cum = counts.map((c) => (run += c));
        return { fi, name: f.name, n: mine.length, pct: cum.map((c) => (mine.length ? (c / mine.length) * 100 : 0)) };
      })
      .filter((r) => r.n > 0);
  }, [ds, ui.item]);

  const pad = { l: 42, r: 16, t: 18, b: 34 };
  const x = (l: number) => pad.l + ((l - 1) / 4) * (W - pad.l - pad.r);
  const y = (p: number) => pad.t + (H - pad.t - pad.b) * (1 - p / 100);
  const anySel = ui.facility >= 0;
  const activeFac = hoveredPt ? hoveredPt.fi : hoveredFac;

  const tip = hoveredPt
    ? (() => {
        const line1 = `${hoveredPt.name} · L${hoveredPt.level}`;
        const line2 = `${Math.round(hoveredPt.pct)}% unlocked (${hoveredPt.n} recipes)`;
        const boxW = Math.max(168, Math.max(line1.length, line2.length) * 7.2 + 22);
        const boxH = 42;
        const tx = Math.max(pad.l, Math.min(W - pad.r - boxW, hoveredPt.cx - boxW / 2));
        const ty = hoveredPt.cy > boxH + 14 ? hoveredPt.cy - boxH - 10 : hoveredPt.cy + 12;
        return { line1, line2, boxW, boxH, tx, ty };
      })()
    : null;

  return (
    <Panel
      id="pH"
      title="Unlock by level"
      why="Share of each facility's recipes available by level. A steep jump means one level gates a lot of content. Click a point to filter."
    >
      <div className="sub" style={{ marginBottom: 4 }}>
        {ui.item !== null ? (
          <>
            Recipes involving <b>{ds.items[ui.item].en}</b>
          </>
        ) : (
          'All recipes'
        )}
        {ui.level > 0 && <> · level filter <b>L{ui.level}</b> marked</>}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mini"
        role="img"
        aria-label="Cumulative share of recipes unlocked by facility level"
        preserveAspectRatio="xMidYMid meet"
      >
        {[0, 50, 100].map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--line)"
              strokeDasharray={t === 0 ? undefined : '3 3'}
              strokeWidth={1}
            />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 12, stroke: 'none' }}>
              {t}%
            </text>
          </g>
        ))}
        {ui.level > 0 && (
          <line x1={x(ui.level)} x2={x(ui.level)} y1={pad.t} y2={H - pad.b} stroke="var(--ink)" strokeDasharray="4 3" strokeWidth={1.2} />
        )}
        {[1, 2, 3, 4, 5].map((l) => (
          <text
            key={l}
            x={x(l)}
            y={H - pad.b + 18}
            textAnchor="middle"
            style={{ fontSize: 12.5, fontWeight: ui.level === l ? 700 : 500, fill: ui.level === l ? 'var(--ink)' : 'var(--body)', stroke: 'none' }}
          >
            L{l}
          </text>
        ))}
        {rows.map((r) => {
          const highlighted = activeFac !== null ? activeFac === r.fi : !anySel || ui.facility === r.fi;
          const strong = activeFac === r.fi || (anySel && ui.facility === r.fi);
          const c = FAC_COLORS[r.fi % FAC_COLORS.length];
          return (
            <g key={r.fi} opacity={highlighted ? 1 : 0.16} style={{ transition: 'opacity 140ms ease' }}>
              <polyline
                points={r.pct.map((p, i) => `${x(i + 1)},${y(p)}`).join(' ')}
                fill="none"
                stroke={c}
                strokeWidth={strong ? 3.2 : 2.1}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {r.pct.map((p, i) => {
                const cx = x(i + 1);
                const cy = y(p);
                return (
                  <circle
                    key={i}
                    cx={cx}
                    cy={cy}
                    r={strong ? 5.5 : 4.2}
                    fill={c}
                    stroke="var(--card)"
                    strokeWidth={2}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredPt({ fi: r.fi, name: r.name, level: i + 1, pct: p, n: r.n, cx, cy })}
                    onMouseLeave={() => setHoveredPt(null)}
                    onClick={() => onCell(r.fi, i + 1)}
                  >
                    <title>{`${r.name} · by L${i + 1}: ${Math.round(p)}% of ${r.n} recipes`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}

        {tip && (
          <g transform={`translate(${tip.tx} ${tip.ty})`} style={{ pointerEvents: 'none' }}>
            <rect width={tip.boxW} height={tip.boxH} rx={7} fill="var(--sel)" />
            <text x={10} y={17} style={{ stroke: 'none', fill: 'var(--selink)', fontWeight: 700, fontSize: 12 }}>
              {tip.line1}
            </text>
            <text x={10} y={33} style={{ stroke: 'none', fill: 'var(--selink)', opacity: 0.85, fontSize: 11 }}>
              {tip.line2}
            </text>
          </g>
        )}
      </svg>

      {/* Interactive Legend: Hover to isolate any facility's curve */}
      <div className="leg" style={{ marginTop: 4 }}>
        {rows.map((r) => {
          const highlighted = activeFac !== null ? activeFac === r.fi : !anySel || ui.facility === r.fi;
          return (
            <span
              key={r.fi}
              onMouseEnter={() => setHoveredFac(r.fi)}
              onMouseLeave={() => setHoveredFac(null)}
              style={{
                opacity: highlighted ? 1 : 0.35,
                cursor: 'pointer',
                fontWeight: activeFac === r.fi ? 700 : 400,
                color: activeFac === r.fi ? 'var(--ink)' : 'var(--sub)',
                transition: 'opacity 140ms ease',
              }}
            >
              <i style={{ background: FAC_COLORS[r.fi % FAC_COLORS.length] }} />
              {r.name}
            </span>
          );
        })}
      </div>
    </Panel>
  );
}

export function InsightPanels(props: Props) {
  return (
    <>
      <DepthPanel ds={props.ds} ui={props.ui} />
      <UnlockPanel {...props} />
    </>
  );
}