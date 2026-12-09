import { TYPE_EQUIPMENT } from '../constants';
import type { Dataset, Recipe, UiState } from '../types';
import { dependencyTree, type DependencyTree } from './path';

/** Equipment that share the same steps and starting materials form one bubble. */
export interface EquipmentGroup {
  key: string;
  steps: number;
  start: number;
  /** equipment items, sorted by name */
  items: number[];
}

/** Equipment made by the given recipes that has a crafting route, most complex first. */
export function complexEquipment(ds: Dataset, recipes: Recipe[]): number[] {
  const made = new Set<number>();
  for (const r of recipes) r.outputs.forEach((o) => made.add(o));
  return [...made]
    .filter((k) => ds.items[k].type === TYPE_EQUIPMENT && ds.depth.has(k))
    .sort((a, b) => {
      const da = ds.depth.get(a)!;
      const db = ds.depth.get(b)!;
      return db[0] - da[0] || db[1] - da[1] || ds.items[a].en.localeCompare(ds.items[b].en);
    });
}

export function groupEquipment(items: number[], ds: Dataset): EquipmentGroup[] {
  const groups = new Map<string, EquipmentGroup>();
  for (const item of items) {
    const [steps, start] = ds.depth.get(item)!;
    const key = `${steps}|${start}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, steps, start, items: [] }));
    g.items.push(item);
  }
  for (const g of groups.values()) g.items.sort((a, b) => ds.items[a].en.localeCompare(ds.items[b].en));
  return [...groups.values()];
}

const routeCache = new WeakMap<Dataset, { all: number[]; routes: Map<number, DependencyTree> }>();
/** Every equipment item with a route, most complex first, and its dependency tree (built once). */
export function equipmentRoutes(ds: Dataset) {
  let c = routeCache.get(ds);
  if (!c) {
    const all = complexEquipment(ds, ds.recipes);
    c = { all, routes: new Map(all.map((k) => [k, dependencyTree(k, ds)])) };
    routeCache.set(ds, c);
  }
  return c;
}

/** Equipment whose crafting route matches the facility, level and selected item (most complex first). */
export function equipmentInScope(ds: Dataset, ui: Pick<UiState, 'facility' | 'level' | 'item'>): number[] {
  const { all, routes } = equipmentRoutes(ds);
  return all.filter((k) => {
    const r = routes.get(k)!;
    if (ui.item !== null && !r.itemSet.has(ui.item)) return false;
    if (ui.facility < 0 && ui.level === 0) return true;
    return [...r.stages].some((s) => {
      const f = Math.floor(s / 10);
      return (ui.facility < 0 || f === ui.facility) && (ui.level === 0 || s % 10 === ui.level);
    });
  });
}
