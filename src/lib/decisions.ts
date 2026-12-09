import { TYPE_EQUIPMENT, TYPE_MATERIAL } from '../constants';
import type { Dataset, Indexes, UiState } from '../types';
import { equipmentInScope } from './equipment';
import { filterRecipes, involvesItem } from './select';

export interface Decisions {
  /** the level the gate card looks past: recipes above this level are "behind the gate" */
  gate: number;
  levelGate: { facility: number; lockedPct: number; crafts: number | null }[];
  lateIngredients: { item: number; uses: number; l5Pct: number }[];
  deepEquipment: { item: number; steps: number; start: number }[];
  unusedMaterials: number;
  noRecipe: number;
  /** how the selected item is used inside the current facility/level scope */
  itemLine: { item: number; asIngredient: number; asProduct: number } | null;
  filtered: boolean;
}

type Scope = Pick<UiState, 'facility' | 'level' | 'item'>;

/** Every card follows the facility, level and item selected in the Explore page. */
export function computeDecisions(ds: Dataset, ix: Indexes, f: Scope): Decisions {
  const filtered = f.facility >= 0 || f.level > 0 || f.item !== null;
  const gate = f.level > 0 ? Math.min(f.level, 4) : 4;

  // recipes in the facility scope (level and item handled per card)
  const inFacility = ds.recipes.filter((r) => f.facility < 0 || r.facility === f.facility);
  const withItem = inFacility.filter((r) => involvesItem(r, f.item));

  const levelGate = ds.facilities
    .map((_, facility) => {
      const rr = withItem.filter((r) => r.facility === facility);
      const behind = rr.filter((r) => r.level > gate).length;
      return {
        facility,
        total: rr.length,
        lockedPct: rr.length ? Math.round((behind / rr.length) * 100) : 0,
        crafts: ix.progression[facility].craftsToNext[gate - 1],
      };
    })
    .filter((p) => p.total > 0 && (filtered ? p.lockedPct > 0 : p.lockedPct >= 50))
    .sort((a, b) => b.lockedPct - a.lockedPct)
    .slice(0, 5);

  const uses = new Map<number, [number, number]>();
  for (const r of withItem)
    for (const [k] of r.inputs) {
      const u = uses.get(k) ?? [0, 0];
      u[0]++;
      if (r.level > gate) u[1]++;
      uses.set(k, u);
    }
  const [minUses, minShare] = filtered ? [3, 0.5] : [50, 0.9];
  const lateIngredients = [...uses]
    .map(([item, [n, late]]) => ({ item, uses: n, l5Pct: late / n }))
    .filter((x) => x.uses >= minUses && x.l5Pct >= minShare)
    .sort((a, b) => (filtered ? b.l5Pct - a.l5Pct : 0) || b.uses - a.uses)
    .slice(0, 5)
    .map((x) => ({ ...x, l5Pct: Math.round(x.l5Pct * 100) }));

  const deepEquipment = equipmentInScope(ds, f)
    .filter((k) => ds.items[k].type === TYPE_EQUIPMENT)
    .sort((a, b) => ds.depth.get(b)![0] - ds.depth.get(a)![0] || ds.depth.get(b)![1] - ds.depth.get(a)![1])
    .slice(0, 5)
    .map((item) => ({ item, steps: ds.depth.get(item)![0], start: ds.depth.get(item)![1] }));

  // unused items: counted inside the facility/level scope
  const scoped = filterRecipes(ds.recipes, f);
  const seen = new Set<number>();
  const used = new Set<number>();
  for (const r of scoped) {
    r.outputs.forEach((o) => seen.add(o));
    r.inputs.forEach(([k]) => {
      seen.add(k);
      used.add(k);
    });
  }
  const noRecipe = ds.items.length - seen.size;
  const unusedMaterials = ds.items.filter((it, i) => it.type === TYPE_MATERIAL && !used.has(i)).length;

  const itemLine =
    f.item === null
      ? null
      : {
          item: f.item,
          asIngredient: scoped.filter((r) => r.inputs.some(([k]) => k === f.item)).length,
          asProduct: scoped.filter((r) => r.outputs.includes(f.item!)).length,
        };

  return { gate, levelGate, lateIngredients, deepEquipment, unusedMaterials, noRecipe, itemLine, filtered };
}
