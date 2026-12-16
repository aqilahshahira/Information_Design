import type { Dataset, Indexes, RawDataset, Recipe } from '../types';
import { isMaintenance } from './network';

export function parseDataset(raw: RawDataset): Dataset {
  const recipes = raw.r.map(
    (r, idx): Recipe => ({
      idx,
      facility: r[0],
      level: r[1],
      inputs: r[3],
      outputs: r[4],
      xp: r[5],
      qty: r[6],
      id: r[7],
    }),
  );
  return {
    facilities: raw.f.map(([key, name]) => ({ key, name })),
    items: raw.it.map(([ko, en, icon, type]) => ({ ko, en, icon, type })),
    recipes,
    all: recipes,
    unused: raw.un.map(([ko, en, type]) => ({ ko, en, type })),
    depth: new Map(Object.entries(raw.dp).map(([k, v]) => [Number(k), [v[0], v[1]]])),
    bestRecipe: new Map(Object.entries(raw.dp).map(([k, v]) => [Number(k), v[2]])),
    base: new Set(raw.bs),
    thresholds: raw.th,
  };
}

/**
 * The view every panel reads. Repair and enhance recipes give back the item they take, so by default they are
 * left out: otherwise they dominate the counts (half of all recipes) and make end-game equipment look "unused".
 */
export function scopeDataset(ds: Dataset, includeMaintenance: boolean): Dataset {
  return includeMaintenance ? { ...ds, recipes: ds.all } : { ...ds, recipes: ds.all.filter((r) => !isMaintenance(r)) };
}

export async function loadDataset(): Promise<Dataset> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/akkadia.json`);
  if (!res.ok) throw new Error(`Could not load data (HTTP ${res.status})`);
  return parseDataset((await res.json()) as RawDataset);
}

/** Built once from the full dataset; independent of the current filters. */
export function buildIndexes(ds: Dataset): Indexes {
  const n = ds.items.length;
  const uses = new Array<number>(n).fill(0);
  const level5Uses = new Array<number>(n).fill(0);
  const products = Array.from({ length: n }, () => new Set<number>());
  const craftProducts = Array.from({ length: n }, () => new Set<number>());
  for (const r of ds.recipes) {
    const craft = !isMaintenance(r);
    for (const [k] of r.inputs) {
      uses[k]++;
      if (r.level === 5) level5Uses[k]++;
      for (const o of r.outputs)
        if (o !== k) {
          products[k].add(o);
          if (craft) craftProducts[k].add(o);
        }
    }
  }
  const edges = products.reduce((a, s) => a + s.size, 0);
  const progression = ds.facilities.map((_, fi) => {
    const rr = ds.recipes.filter((r) => r.facility === fi && !isMaintenance(r));
    const counts = [0, 0, 0, 0, 0];
    rr.forEach((r) => counts[r.level - 1]++);
    let running = 0;
    const unlockedPct = counts.map((v) => {
      running += v;
      return rr.length ? Math.round((running / rr.length) * 100) : 0;
    });
    const craftsToNext = [1, 2, 3, 4].map((lv) => {
      const xs = rr.filter((r) => r.level <= lv && r.xp > 0).map((r) => r.xp);
      if (!xs.length) return null;
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      return Math.round((ds.thresholds[fi][lv] - ds.thresholds[fi][lv - 1]) / mean);
    });
    return { counts, unlockedPct, craftsToNext };
  });
  return { uses, level5Uses, products, craftProducts, edges, progression };
}
