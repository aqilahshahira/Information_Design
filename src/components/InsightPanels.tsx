import { useEffect, useMemo, useState } from 'react';
import { filterRecipes, involvesItem } from '../lib/select';
import type { Dataset, UiState } from '../types';
import { Panel } from './Panel';
import { Unavailable } from './Unavailable';
import { availability } from '../lib/availability';

const FAC_COLORS = ['#2A78D6', '#E0602B', '#1F9E78', '#8E5BD6', '#B8860B', '#D6456E', '#7A8B2E'];
const W = 640;
const H = 200;

interface Props {
  ds: Dataset;
  ui: UiState;
  onCell: (facility: number, level: number) => void;
  onItem?: (item: number) => void;
}

/** How deep is the content? Items made by the filtered recipes, grouped by crafting steps on their easiest route. */
function DepthPanel({ ds, ui, onItem }: Pick<Props, 'ds' | 'ui' | 'onItem'>) {
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => setPick(null), [ui.facility, ui.level, ui.item]);
  const { bins, groups, total, median, deepest } = useMemo(() => {
    const recipes = filterRecipes(ds.recipes, ui).filter((r) => involvesItem(r, ui.item));
    const made = new Set<number>();
    for (const r of recipes) for (const o of r.outputs) if (ds.depth.has(o)) made.add(o);
    const steps = [...made].map((i) => ds.depth.get(i)![0]).sort((a, b) => a - b);
    const max = Math.max(8, ...steps);
    const bins = Array.from({ length: max }, (_, i) => steps.filter((s) => s === i + 1).length);
    const groups = Array.from({ length: max }, (_, i) => [...made].filter((it) => ds.depth.get(it)![0] === i + 1));
    return { bins, groups, total: steps.length, median: steps.length ? steps[Math.floor(steps.length / 2)] : 0, deepest: steps[steps.length - 1] ?? 0 };
  }, [ds, ui.facility, ui.level, ui.item]);

  const selDepth = ui.item !== null ? ds.depth.get(ui.item)?.[0] : undefined;
  const top = Math.max(1, ...bins);
  const pad = { l: 40, r: 10, t: 20, b: 44 };
  const bw = (W - pad.l - pad.r) / bins.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);

  return (
    <Panel
      id="pG"
      title={ui.item !== null ? `Crafting depth distribution: ${ds.items[ui.item].en}` : 'Crafting depth distribution'}
      why="Depth = how many crafting steps an item needs, counting from raw materials (1 step = one recipe, such as smelting ore into an ingot). With an item selected, bars count items made in recipes that involve it; otherwise all items. Orange = your item."
    >
      {selDepth !== undefined ? (
        <div className="depthhead">
          <div className="depthbig">
            <b>{selDepth}</b>
            <span>{selDepth === 1 ? 'step' : 'steps'}</span>
          </div>
          <div className="sub">
            <b style={{ color: 'var(--ink)' }}>{ds.items[ui.item!].en}</b> is {selDepth} {selDepth === 1 ? 'recipe' : 'recipes'} from raw materials.{(bins[selDepth - 1] ?? 0) === 0 && ' Not in the chart at this filter.'}
          </div>
        </div>
      ) : (
        <div className="sub">
          {total.toLocaleString()} items · typical {median} steps · deepest {deepest}
        </div>
      )}
      {total > 0 && (
        <div className="depthkey" aria-hidden="true">
          {selDepth !== undefined && (
            <span>
              <i style={{ background: 'var(--org-c, #E0602B)' }} /> {ds.items[ui.item!].en}
            </span>
          )}
          {ui.item !== null && <span>
            <i style={{ background: 'var(--blue)' }} /> {ui.item !== null ? 'related items' : 'all items'}
          </span>}
        </div>
      )}
      {total > 0 && (
      <svg viewBox={`0 0 ${W} ${H}`} className="mini" role="img" aria-label="Items by crafting steps" preserveAspectRatio="xMidYMid meet">
        {(top >= 2 ? [0, 0.5, 1] : [0, 1]).map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(top * t)} y2={y(top * t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(top * t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
              {Math.round(top * t)}
            </text>
          </g>
        ))}
        {bins.map((v, i) => {
          const sel = selDepth === i + 1;
          const x = pad.l + i * bw + 5;
          return (
            <g
              key={i}
              className={v > 0 ? 'bar' : undefined}
              style={v > 0 ? { cursor: 'pointer' } : undefined}
              role={v > 0 ? 'button' : undefined}
              tabIndex={v > 0 ? 0 : undefined}
              aria-label={v > 0 ? `${i + 1} steps: ${v} items. Show which items` : undefined}
              aria-pressed={v > 0 ? pick === i + 1 : undefined}
              onClick={() => v > 0 && setPick(pick === i + 1 ? null : i + 1)}
              onKeyDown={(e) => {
                if (v > 0 && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setPick(pick === i + 1 ? null : i + 1);
                }
              }}
            >
              <title>{`${i + 1} steps: ${v} items. Click to see which`}</title>
              <rect x={x - 3} y={pad.t} width={bw - 4} height={H - pad.t - pad.b + 20} fill="transparent" />
              <rect x={x} y={y(v)} width={bw - 10} height={Math.max(0, H - pad.b - y(v))} rx={3} fill={sel ? 'var(--org-c, #E0602B)' : 'var(--blue)'} stroke={pick === i + 1 ? 'var(--ink)' : 'none'} strokeWidth={2.5} />
              {v > 0 && (
                <text x={x + (bw - 10) / 2} y={y(v) - 4} textAnchor="middle" style={{ fontSize: 'var(--t-cap)', fill: 'var(--ink)', fontWeight: sel ? 700 : 400 }}>
                  {sel ? `${v} · ◀ here` : v}
                </text>
              )}
              <text x={x + (bw - 10) / 2} y={H - pad.b + 16} textAnchor="middle" style={{ fontSize: 'var(--t-body)' }}>
                {i + 1}
              </text>
            </g>
          );
        })}
        <text x={(W + pad.l) / 2} y={H - 4} textAnchor="middle" style={{ fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
          crafting steps
        </text>
      </svg>
      )}
      {total > 0 && pick === null && <div className="sub depthhint">Click a bar for its items</div>}
      {pick !== null && groups[pick - 1]?.length > 0 && (
        <div className="depthlist" role="group" aria-label={`Items that need ${pick} steps`}>
          <div className="sub">
            <b style={{ color: 'var(--ink)' }}>{groups[pick - 1].length}</b> {groups[pick - 1].length === 1 ? 'item' : 'items'} at {pick} {pick === 1 ? 'step' : 'steps'}.
          </div>
          <div className="chips">
            {groups[pick - 1].slice(0, 12).map((it) => (
              <button key={it} type="button" className={`tagchip${it === ui.item ? ' on' : ''}`} onClick={() => onItem?.(it)}>
                {ds.items[it].en}
              </button>
            ))}
            {groups[pick - 1].length > 12 && <span className="sub">+{groups[pick - 1].length - 12} more</span>}
          </div>
        </div>
      )}
      {total === 0 && ui.item !== null && <Unavailable ds={ds} ui={ui} />}
      {total === 0 && ui.item !== null && !availability(ds, ui)?.missing && (
        <div className="empty warn" role="status">
          No item is crafted from <b>{ds.items[ui.item].en}</b> at this facility and level, so there is nothing to count. Press “Reset filters” to see the whole system.
        </div>
      )}
      {total === 0 && ui.item === null && ( <div className="empty">No crafted items match the current filters, so there is nothing to count here.</div>)}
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

  const pad = { l: 48, r: 18, t: 14, b: 44 };
  const x = (l: number) => pad.l + ((l - 1) / 4) * (W - pad.l - pad.r);
  const y = (p: number) => pad.t + (H - pad.t - pad.b) * (1 - p / 100);
  const anySel = ui.facility >= 0;

  return (
    <Panel
      id="pH"
      title={ui.item !== null ? `Level unlock curve: ${ds.items[ui.item].en}` : 'Level unlock curve'}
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
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" style={{ fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
              {t}%
            </text>
          </g>
        ))}
        {ui.level > 0 && <line x1={x(ui.level)} x2={x(ui.level)} y1={pad.t} y2={H - pad.b} stroke="var(--ink)" strokeDasharray="4 3" strokeWidth={1} />}
        {[1, 2, 3, 4, 5].map((l) => (
          <text key={l} x={x(l)} y={H - pad.b + 17} textAnchor="middle" style={{ fontSize: 'var(--t-body)' }}>
            L{l}
          </text>
        ))}
        <text x={(W + pad.l) / 2} y={H - 4} textAnchor="middle" style={{ fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
          level (cumulative %)
        </text>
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
      {rows.length === 0 && (
        <div className="empty">
          No recipes involve {ui.item !== null ? <b>{ds.items[ui.item].en}</b> : 'this item'}, so there is no unlock curve.
        </div>
      )}
      {rows.length > 0 && ui.facility >= 0 && !rows.some((r) => r.fi === ui.facility) && (
        <Unavailable ds={ds} ui={ui} />
      )}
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
      <DepthPanel ds={props.ds} ui={props.ui} onItem={props.onItem} />
      <UnlockPanel {...props} />
    </>
  );
}
