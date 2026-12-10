import { useMemo } from 'react';
import { filterRecipes, involvesItem } from '../lib/select';
import type { Dataset, UiState } from '../types';
import { Panel } from './Panel';

const FAC_COLORS = ['#2A78D6', '#E0602B', '#1F9E78', '#8E5BD6', '#B8860B', '#D6456E', '#7A8B2E'];
const W = 640;
const H = 200;

interface Props {
  ds: Dataset;
  ui: UiState;
  onCell: (facility: number, level: number) => void;
}

/** How deep is the content? Items made by the filtered recipes, grouped by crafting steps on their easiest route. */
function DepthPanel({ ds, ui }: Pick<Props, 'ds' | 'ui'>) {
  const { bins, total, median, deepest } = useMemo(() => {
    const recipes = filterRecipes(ds.recipes, ui).filter((r) => involvesItem(r, ui.item));
    const made = new Set<number>();
    for (const r of recipes) for (const o of r.outputs) if (ds.depth.has(o)) made.add(o);
    const steps = [...made].map((i) => ds.depth.get(i)![0]).sort((a, b) => a - b);
    const max = Math.max(8, ...steps);
    const bins = Array.from({ length: max }, (_, i) => steps.filter((s) => s === i + 1).length);
    return { bins, total: steps.length, median: steps.length ? steps[Math.floor(steps.length / 2)] : 0, deepest: steps[steps.length - 1] ?? 0 };
  }, [ds, ui.facility, ui.level, ui.item]);

  const selDepth = ui.item !== null ? ds.depth.get(ui.item)?.[0] : undefined;
  const top = Math.max(1, ...bins);
  const pad = { l: 40, r: 10, t: 14, b: 34 };
  const bw = (W - pad.l - pad.r) / bins.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);

  return (
    <Panel
      id="pG"
      title={ui.item !== null ? `How deep is ${ds.items[ui.item].en}?` : 'How deep is the content?'}
      why="How many crafting steps items need on their easiest route. Follows the facility, level and item filters."
    >
      <div className="sub">
        {total.toLocaleString()} items · median {median} steps · deepest {deepest}
        {selDepth !== undefined && (
          <>
            {' '}
            · <b style={{ color: 'var(--ink)' }}>{ds.items[ui.item!].en}</b>: {selDepth} steps
          </>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mini" role="img" aria-label="Items by crafting steps" preserveAspectRatio="xMidYMid meet">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(top * t)} y2={y(top * t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(top * t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 12 }}>
              {Math.round(top * t)}
            </text>
          </g>
        ))}
        {bins.map((v, i) => {
          const sel = selDepth === i + 1;
          const x = pad.l + i * bw + 5;
          return (
            <g key={i}>
              <title>{`${i + 1} steps: ${v} items`}</title>
              <rect x={x} y={y(v)} width={bw - 10} height={Math.max(0, H - pad.b - y(v))} rx={3} fill={sel ? 'var(--org-c, #E0602B)' : 'var(--blue)'} />
              {v > 0 && (
                <text x={x + (bw - 10) / 2} y={y(v) - 4} textAnchor="middle" style={{ fontSize: 12, fill: 'var(--ink)' }}>
                  {v}
                </text>
              )}
              <text x={x + (bw - 10) / 2} y={H - pad.b + 16} textAnchor="middle" style={{ fontSize: 13 }}>
                {i + 1}
              </text>
            </g>
          );
        })}
        <text x={(W + pad.l) / 2} y={H - 3} textAnchor="middle" style={{ fill: 'var(--sub)', fontSize: 12 }}>
          crafting steps on the easiest route
        </text>
      </svg>
    </Panel>
  );
}

/** When does each facility's content unlock? Cumulative share of recipes available by level. */
function UnlockPanel({ ds, ui, onCell }: Props) {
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

  const pad = { l: 40, r: 14, t: 14, b: 34 };
  const x = (l: number) => pad.l + ((l - 1) / 4) * (W - pad.l - pad.r);
  const y = (p: number) => pad.t + (H - pad.t - pad.b) * (1 - p / 100);
  const anySel = ui.facility >= 0;

  return (
    <Panel
      id="pH"
      title={ui.item !== null ? `When does ${ds.items[ui.item].en} unlock?` : 'When does content unlock?'}
      why="Share of each facility's recipes available by level. A steep jump means one level gates a lot of content. Click a point to filter."
    >
      <div className="sub">
        {ui.item !== null ? `Recipes involving ${ds.items[ui.item].en}` : 'All recipes'}
        {ui.level > 0 && <> · level filter L{ui.level} marked</>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mini" role="img" aria-label="Cumulative share of recipes unlocked by facility level" preserveAspectRatio="xMidYMid meet">
        {[0, 50, 100].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 12 }}>
              {t}%
            </text>
          </g>
        ))}
        {ui.level > 0 && <line x1={x(ui.level)} x2={x(ui.level)} y1={pad.t} y2={H - pad.b} stroke="var(--ink)" strokeDasharray="4 3" strokeWidth={1} />}
        {[1, 2, 3, 4, 5].map((l) => (
          <text key={l} x={x(l)} y={H - pad.b + 16} textAnchor="middle" style={{ fontSize: 13 }}>
            L{l}
          </text>
        ))}
        {rows.map((r) => {
          const on = !anySel || ui.facility === r.fi;
          const c = FAC_COLORS[r.fi % FAC_COLORS.length];
          return (
            <g key={r.fi} opacity={on ? 1 : 0.22}>
              <polyline points={r.pct.map((p, i) => `${x(i + 1)},${y(p)}`).join(' ')} fill="none" stroke={c} strokeWidth={on && anySel ? 3 : 2} />
              {r.pct.map((p, i) => (
                <circle
                  key={i}
                  cx={x(i + 1)}
                  cy={y(p)}
                  r={on ? 4.5 : 3}
                  fill={c}
                  stroke="var(--card)"
                  strokeWidth={2}
                  style={{ cursor: 'pointer' }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${r.name}, by L${i + 1}: ${Math.round(p)}% of ${r.n} recipes. Press to filter.`}
                  onClick={() => onCell(r.fi, i + 1)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onCell(r.fi, i + 1);
                    }
                  }}
                >
                  <title>{`${r.name} · by L${i + 1}: ${Math.round(p)}% of ${r.n} recipes`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="leg" style={{ marginTop: 2 }}>
        {rows.map((r) => (
          <span key={r.fi} style={{ opacity: !anySel || ui.facility === r.fi ? 1 : 0.4 }}>
            <i style={{ background: FAC_COLORS[r.fi % FAC_COLORS.length] }} />
            {r.name}
          </span>
        ))}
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
