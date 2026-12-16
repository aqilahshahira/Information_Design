import { Fragment, useMemo, useState } from 'react';
import { LEVELS } from '../constants';
import { filterRecipes, involvesItem, isCraft, isUsed, parseCraftLog } from '../lib/select';
import type { Dataset, Indexes, UiState } from '../types';
import { availability } from '../lib/availability';
import { Panel } from './Panel';
import { Unavailable } from './Unavailable';

interface Props {
  ds: Dataset;
  ix: Indexes;
  ui: UiState;
  onCell: (facility: number, level: number) => void;
  onCraftLog: (log: UiState['craftLog']) => void;
  onItem?: (item: number) => void;
}

/** Q1: designed vs used, as one facility × level grid. */
export function DesignedUsedPanel({ ds, ix, ui, onCell, onCraftLog, onItem }: Props) {
  const [logError, setLogError] = useState<string | null>(null);
  const labels = ui.craftLog ? ['Crafted', 'Never crafted'] : ['Used by other recipes', 'Unused by other recipes'];
  const { cells, max, tops } = useMemo(() => {
    const all = ds.recipes.filter((r) => involvesItem(r, ui.item));
    const cells = ds.facilities.map(() => LEVELS.map(() => [0, 0, 0]));
    for (const r of all) cells[r.facility][r.level - 1][!isCraft(r) ? 2 : isUsed(r, ui.craftLog, ix) ? 0 : 1]++;
    const max = Math.max(1, ...cells.flat().map((c) => c[1]));
    const tops = cells
      .flatMap((a, f) => a.map((c, l) => ({ f, l, n: c[1] })))
      .sort((a, b) => b.n - a.n)
      .slice(0, 3);
    return {
      cells,
      max,
      tops,
    };
  }, [ds, ix, ui.facility, ui.level, ui.item, ui.craftLog]);

  /** the unused recipes under the current filters, so the counts in the grid can be inspected */
  const unusedList = useMemo(
    () =>
      filterRecipes(ds.recipes.filter((r) => involvesItem(r, ui.item)), ui)
        .filter((r) => isCraft(r) && !isUsed(r, ui.craftLog, ix))
        .sort((a, b) => a.facility - b.facility || a.level - b.level),
    [ds, ix, ui.facility, ui.level, ui.item, ui.craftLog],
  );
  const shownLevels = ui.level > 0 ? [ui.level] : LEVELS;
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const { log, matched } = parseCraftLog(await file.text(), ds.all);
    setLogError(matched ? null : 'No rows match recipe_id values in the data.');
    if (log) onCraftLog(log);
  };

  return (
    <Panel
      id="pA"
      title={ui.item !== null ? `Unused recipe map: ${ds.items[ui.item].en}` : 'Unused recipe map'}
      why="Each cell shows unused recipes / all recipes for one facility and level. Darker orange means more unused recipes. Click a cell to filter every graph."
    >
      <div className="note" style={{ margin: '10px 0' }}>
        {ui.craftLog ? (
          'Based on the loaded craft log.'
        ) : (
          <>
            <b>No craft log loaded: structure-based.</b> “Used” means the output feeds another recipe, not that a
            player crafted it.
          </>
        )}
      </div>
      <Unavailable ds={ds} ui={ui} />
      <div className="grid" hidden={availability(ds, ui)?.missing} style={{
          gridTemplateColumns: `110px repeat(${shownLevels.length},1fr)`,
          ...(ui.facility >= 0 ? { gridTemplateRows: 'auto 56px', gridAutoRows: '56px', alignContent: 'start' } : {}),
        }}>
        <div />
        {shownLevels.map((l) => (
          <div key={l} className="sub">
            L{l}
          </div>
        ))}
        {ds.facilities.map((f, fi) =>
          ui.facility >= 0 && ui.facility !== fi ? null : (
          <Fragment key={f.key}>
            <div className="r" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 4 }}>
              {f.name}
            </div>
            {cells[fi].map(([u, dead, m], li) => {
              if (ui.level > 0 && ui.level !== li + 1) return null;
              const a = dead ? Math.max(0.1, Math.sqrt(dead / max)) : 0;
              if (u + dead + m === 0)
                return (
                  <div key={li} className="cell" aria-label={`${f.name} L${li + 1}: no recipes`} style={{ background: 'var(--bg)', color: '#8a8f98', cursor: 'default' }}>
                    –
                  </div>
                );
              return (
                <button
                  key={li}
                  type="button"
                  className="cell"
                  aria-pressed={ui.facility === fi && ui.level === li + 1}
                  aria-label={`${f.name} L${li + 1}: ${dead} of ${u + dead + m} recipes are ${labels[1].toLowerCase()}`}
                  onClick={() => onCell(fi, li + 1)}
                  style={{
                    background: a ? `rgba(var(--org),${a.toFixed(2)})` : 'var(--bg)',
                    color: a > 0.55 ? '#fff' : 'var(--ink)',
                  }}
                >
                  {dead}
                  <span style={{ opacity: 0.8 }}>/{u + dead + m}</span>
                </button>
              );
            })}
          </Fragment>
          ),
        )}
      </div>
      <div className="sub" style={{ margin: '6px 0' }}>
        Cell = {labels[1].toLowerCase()} / all recipes. Darker orange = more recipes marked “{labels[1]}”. Press a cell to
        filter. {ui.item !== null && <>Only recipes that make or use <b>{ds.items[ui.item].en}</b>. </>}Largest: {tops.map((t) => `${ds.facilities[t.f].name} L${t.l + 1} (${t.n})`).join(', ')}
      </div>
      {unusedList.length > 0 && (
        <details className="unusedlist">
          <summary>
            <b>Show the {unusedList.length.toLocaleString()} unused recipes</b>
          </summary>
          <div className="chips">
            {unusedList.slice(0, 30).map((r) => (
              <button key={r.idx} type="button" className="tagchip" title={r.id} onClick={() => onItem?.(r.outputs[0])}>
                {ds.items[r.outputs[0]].en} <span className="sub">{ds.facilities[r.facility].name} L{r.level}</span>
              </button>
            ))}
            {unusedList.length > 30 && <span className="sub">+{(unusedList.length - 30).toLocaleString()} more · click a heatmap cell to narrow down</span>}
          </div>
        </details>
      )}
      <div className="row">
        <label className="chip" htmlFor="craft-log" title="Optional. A CSV with two columns: recipe_id, count. Switches the grid from structure-based to real usage.">
          Load craft log CSV
        </label>
        <input id="craft-log" type="file" accept=".csv,text/csv" hidden onChange={(e) => readFile(e.target.files?.[0])} />
        {ui.craftLog && (
          <button type="button" className="chip" onClick={() => onCraftLog(null)}>
            Remove log
          </button>
        )}
        <span className="sub" style={{ alignSelf: 'center' }}>
          {logError ?? ''}
        </span>
        <span className="heatleg" aria-hidden="true">
          fewer <i /> more
        </span>
      </div>
    </Panel>
  );
}
