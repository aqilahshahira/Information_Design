import { useMemo } from 'react';
import { filterRecipes, involvesItem, isCraft, isUsed } from '../lib/select';
import type { Dataset, Indexes, UiState } from '../types';

/** Headline counts for the current filters, kept beside the filters that drive them. */
export function SidebarStats({ ds, ix, ui }: { ds: Dataset; ix: Indexes; ui: UiState }) {
  const { designed, used, maint } = useMemo(() => {
    const all = filterRecipes(
      ds.recipes.filter((r) => involvesItem(r, ui.item)),
      ui,
    );
    const cur = all.filter(isCraft);
    return { designed: all.length, used: cur.filter((r) => isUsed(r, ui.craftLog, ix)).length, maint: all.length - cur.length };
  }, [ds, ix, ui.facility, ui.level, ui.item, ui.craftLog]);
  const labels = ui.craftLog ? ['Crafted', 'Never crafted'] : ['Used in other recipes', 'Not used in other recipes'];
  const rows: [string, string, string][] = [
    ['Recipes', designed.toLocaleString(), 'Recipes that make something, matching the current filters.'],
    [
      labels[0],
      `${used.toLocaleString()} (${designed - maint ? Math.round((used / (designed - maint)) * 100) : 0}%)`,
      ui.craftLog ? 'Recipes that appear in the loaded craft log.' : 'Crafting recipes whose output is an ingredient of another crafting recipe.',
    ],
    [labels[1], (designed - maint - used).toLocaleString(), ui.craftLog ? 'Recipes missing from the craft log.' : 'Crafting recipes whose output no other crafting recipe uses.'],
  ];
  if (maint > 0) rows.push(['Repair & enhance', maint.toLocaleString(), 'Recipes that only give back the same item. Never counted as unused.']);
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
