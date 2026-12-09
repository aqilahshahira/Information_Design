import { Fragment, useMemo, useState } from 'react';
import { LEVELS } from '../constants';
import { involvesItem, isUsed, parseCraftLog } from '../lib/select';
import type { Dataset, Indexes, UiState } from '../types';
import { Panel } from './Panel';

interface Props {
  ds: Dataset;
  ix: Indexes;
  ui: UiState;
  onCell: (facility: number, level: number) => void;
  onCraftLog: (log: UiState['craftLog']) => void;
}

/** Q1: designed vs used, as one facility × level grid. */
export function DesignedUsedPanel({ ds, ix, ui, onCell, onCraftLog }: Props) {
  const [logError, setLogError] = useState<string | null>(null);
  const labels = ui.craftLog ? ['Crafted', 'Never crafted'] : ['Feeds another recipe', 'Dead end'];
  const { cells, max, tops } = useMemo(() => {
    const all = ds.recipes.filter((r) => involvesItem(r, ui.item));
    const cells = ds.facilities.map(() => LEVELS.map(() => [0, 0]));
    for (const r of all) cells[r.facility][r.level - 1][isUsed(r, ui.craftLog, ix) ? 0 : 1]++;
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

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const { log, matched } = parseCraftLog(await file.text(), ds.recipes);
    setLogError(matched ? null : 'No rows match recipe_id values in the data.');
    if (log) onCraftLog(log);
  };

  return (
    <Panel
      id="pA"
      title="Designed vs used"
      why="One grid shows facility and level together, so the biggest gap stands out without comparing two charts."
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
      <div className="grid" style={{ gridTemplateColumns: '116px repeat(5,1fr)' }}>
        <div />
        {LEVELS.map((l) => (
          <div key={l} className="sub" style={{ fontWeight: 600 }}>
            L{l}
          </div>
        ))}
        {ds.facilities.map((f, fi) => (
          <Fragment key={f.key}>
            <div className="r" style={{ display: 'flex', alignItems: 'center' }}>
              {f.name}
            </div>
            {cells[fi].map(([u, dead], li) => {
              // Sequential Color Scale: keep low counts calm so true bottlenecks pop
              const ratio = dead / max;
              const alpha = dead === 0 ? 0 : Math.min(0.96, 0.06 + Math.pow(ratio, 0.62) * 0.9);
              const isDarkText = alpha <= 0.48;
              return (
                <button
                  key={li}
                  type="button"
                  className="cell"
                  aria-pressed={ui.facility === fi && ui.level === li + 1}
                  aria-label={`${f.name} L${li + 1}: ${dead} of ${u + dead} recipes are ${labels[1].toLowerCase()}`}
                  onClick={() => onCell(fi, li + 1)}
                  style={{
                    background: alpha ? `rgba(var(--org),${alpha.toFixed(2)})` : 'var(--bg)',
                    borderColor: alpha ? 'transparent' : 'var(--line)',
                    color: isDarkText ? 'var(--ink)' : '#ffffff',
                  }}
                >
                  <span style={{ fontWeight: dead > 0 && ratio > 0.25 ? 700 : 500 }}>{dead}</span>
                  <span style={{ opacity: isDarkText ? 0.65 : 0.85 }}>/{u + dead}</span>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="sub" style={{ margin: '6px 0' }}>
        Cell = {labels[1].toLowerCase()} / designed. Darker orange = more recipes marked “{labels[1]}”. Press a cell to
        filter. {ui.item !== null && <>Only recipes that make or use <b>{ds.items[ui.item].en}</b>. </>}Largest: {tops.map((t) => `${ds.facilities[t.f].name} L${t.l + 1} (${t.n})`).join(', ')}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <label className="chip" htmlFor="craft-log">
          Load craft log CSV
        </label>
        <input id="craft-log" type="file" accept=".csv,text/csv" hidden onChange={(e) => readFile(e.target.files?.[0])} />
        {ui.craftLog && (
          <button type="button" className="chip" onClick={() => onCraftLog(null)}>
            Remove log
          </button>
        )}
        <span className="sub" style={{ alignSelf: 'center' }}>
          {logError ?? 'recipe_id, count'}
        </span>
      </div>
    </Panel>
  );
}