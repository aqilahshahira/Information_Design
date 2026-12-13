import { useMemo } from 'react';
import { filterRecipes, involvesItem, isUsed } from '../lib/select';
import type { Dataset, Indexes, UiState } from '../types';

/** Headline counts for the current filters, kept beside the filters that drive them. */
export function SidebarStats({ ds, ix, ui }: { ds: Dataset; ix: Indexes; ui: UiState }) {
  const { designed, used } = useMemo(() => {
    const cur = filterRecipes(
      ds.recipes.filter((r) => involvesItem(r, ui.item)),
      ui,
    );
    return { designed: cur.length, used: cur.filter((r) => isUsed(r, ui.craftLog, ix)).length };
  }, [ds, ix, ui.facility, ui.level, ui.item, ui.craftLog]);
  const labels = ui.craftLog ? ['Crafted', 'Never crafted'] : ['Used by other recipes', 'Unused by other recipes'];
  const rows: [string, string, string][] = [
    ['Recipes', designed.toLocaleString(), 'Recipes that match the current filters.'],
    [
      labels[0],
      `${used.toLocaleString()} (${designed ? Math.round((used / designed) * 100) : 0}%)`,
      ui.craftLog ? 'Recipes that appear in the loaded craft log.' : 'Recipes whose output is an ingredient of another recipe.',
    ],
    [labels[1], (designed - used).toLocaleString(), ui.craftLog ? 'Recipes missing from the craft log.' : 'Recipes whose output no other recipe uses.'],
  ];
  return (
    <dl className="sidestats" aria-label="Recipe counts for the current filters">
      {rows.map(([k, v, hint]) => (
        <div key={k} title={hint}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
