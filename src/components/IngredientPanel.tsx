import { useMemo } from 'react';
import { SPECTRUM, TYPE_NAMES } from '../constants';
import { filterRecipes, ingredientCounts, productCounts, topN } from '../lib/select';
import type { Dataset, Measure, UiState } from '../types';
import { BarRow } from './BarRow';
import { ItemIcon } from './ItemIcon';
import { Panel } from './Panel';

interface Props {
  ds: Dataset;
  ui: UiState;
  onMeasure: (m: Measure) => void;
  onItem: (item: number) => void;
  onShowUnused: (open: boolean) => void;
}

/** Q2 · Q3: which ingredients matter most — one ranking with a switchable measure. */
export function IngredientPanel({ ds, ui, onMeasure, onItem, onShowUnused }: Props) {
  const { top, spectrum, seen, values } = useMemo(() => {
    const all = filterRecipes(ds.recipes, ui);
    const cur = all;
    const counts = ingredientCounts(cur);
    const seen = new Set<number>();
    for (const r of cur) {
      r.inputs.forEach(([k]) => seen.add(k));
      r.outputs.forEach((o) => seen.add(o));
    }
    const spectrum = SPECTRUM.map(() => 0);
    seen.forEach((k) => {
      const c = counts.get(k) ?? 0;
      const i = SPECTRUM.findIndex((b) => c >= b.min && c <= b.max);
      if (i >= 0) spectrum[i]++;
    });
    const values = ui.measure === 'recipes' ? counts : productCounts(cur);
    const top = topN(values, 10);
    return { top, spectrum, seen: Math.max(1, seen.size), values };
  }, [ds, ui.facility, ui.level, ui.measure]);

  const unusedByType = useMemo(
    () => TYPE_NAMES.map((name, i) => ({ name, items: ds.unused.filter((x) => x.type === i) })).filter((g) => g.items.length),
    [ds],
  );
  const max = top.length ? top[0][1] : 1;

  return (
    <Panel
      id="pB"
      title={ui.item !== null ? `Ingredient importance ranking: ${ds.items[ui.item].en}` : 'Ingredient importance ranking'}
      why="The longer the bar, the more recipes use that item. Click a bar to select the item."
    >
      <div style={{ display: 'flex', height: 22, borderRadius: 4, overflow: 'hidden' }}>
        {spectrum.map((c, i) => (
          <span
            key={i}
            title={`${SPECTRUM[i].label}: ${c} items`}
            style={{ width: `${(c / seen) * 100}%`, background: SPECTRUM[i].color }}
          />
        ))}
      </div>
      <div className="leg" style={{ margin: '6px 0' }}>
        {spectrum.map((c, i) => (
          <span key={i}>
            <i style={{ background: SPECTRUM[i].color }} />
            {SPECTRUM[i].label} · {c.toLocaleString()}
          </span>
        ))}
      </div>
      <details open={ui.showUnused} onToggle={(e) => onShowUnused(e.currentTarget.open)}>
        <summary>
          <b>{ds.unused.length} items appear in no recipe at all</b>
        </summary>
        <div className="sub">{unusedByType.map((g) => `${g.name} ${g.items.length}`).join(' · ')}</div>
        <div className="sub" style={{ marginTop: 4 }}>
          Some of these are environment or system items, such as Air, Water or Bedrock, that are not meant to be crafted. Treat the list as candidates to check, not as proven waste.
        </div>
        {unusedByType.map((g) => (
          <div key={g.name} style={{ marginTop: 4 }}>
            <b style={{ fontSize: 'var(--t-cap)' }}>{g.name}</b>
            <div className="sub">
              {g.items.slice(0, 30).map((x) => x.en).join(', ')}
              {g.items.length > 30 ? ` and ${g.items.length - 30} more` : ''}
            </div>
          </div>
        ))}
      </details>
      <div style={{ margin: '10px 0 6px' }}>
        <span className="seg" role="group" aria-label="Measure">
          <button type="button" aria-pressed={ui.measure === 'recipes'} onClick={() => onMeasure('recipes')}>
            Recipes using it
          </button>
          <button type="button" aria-pressed={ui.measure === 'products'} onClick={() => onMeasure('products')}>
            Distinct products
          </button>
        </span>
      </div>
      {top.length ? (
        [...top, ...(ui.item !== null && !top.some(([k]) => k === ui.item) ? ([[ui.item, values.get(ui.item) ?? 0]] as [number, number][]) : [])].map(([k, v]) => (
          <BarRow
            key={k}
            label={ds.items[k].en}
            icon={<ItemIcon item={ds.items[k]} />}
            selected={ui.item === k}
            segments={[{ value: v, color: 'var(--blue)' }]}
            max={max}
            count={v}
            onPress={() => onItem(k)}
          />
        ))
      ) : (
        <div className="sub">No recipes match.</div>
      )}
    </Panel>
  );
}
