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
  const labels = ui.craftLog ? ['Crafted', 'Never crafted'] : ['Feeds another recipe', 'Dead end'];
  const rows: [string, string][] = [
    ['Designed', designed.toLocaleString()],
    [labels[0], `${used.toLocaleString()} (${designed ? Math.round((used / designed) * 100) : 0}%)`],
    [labels[1], (designed - used).toLocaleString()],
  ];
  return (
    <dl className="sidestats" aria-label="Recipe counts for the current filters">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
