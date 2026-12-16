import type { Dataset, UiState } from '../types';
import { filterRecipes, involvesItem } from './select';
import { isMaintenance } from './network';

export interface Availability {
  /** the selected item has no recipe under the current facility and level */
  missing: boolean;
  /** where it does appear, e.g. "Utility Workbench L1–L2, Anvil L5" */
  where: string;
  /** the current filter, e.g. "Enhancement Table L3" */
  filter: string;
  /** the item is only in repair / enhance recipes, which are currently left out */
  maintOnly: boolean;
}

const range = (ls: number[]) => {
  const s = [...new Set(ls)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `L${s[i]}–L${s[j]}` : `L${s[i]}`);
    i = j + 1;
  }
  return out.join(', ');
};

/** Tells the graphs why they are empty: the selected item is not crafted or used under the current filter. */
export function availability(ds: Dataset, ui: Pick<UiState, 'facility' | 'level' | 'item'>): Availability | null {
  if (ui.item === null) return null;
  const mine = ds.recipes.filter((r) => involvesItem(r, ui.item));
  const here = filterRecipes(mine, ui);
  const byFac = new Map<number, number[]>();
  for (const r of mine) byFac.set(r.facility, [...(byFac.get(r.facility) ?? []), r.level]);
  const where = [...byFac].map(([f, ls]) => `${ds.facilities[f].name} ${range(ls)}`).join('; ');
  const filter =
    [ui.facility >= 0 ? ds.facilities[ui.facility].name : '', ui.level > 0 ? `L${ui.level}` : ''].filter(Boolean).join(' ') || 'all facilities';
  const hiddenMaint = ds.all.some((r) => involvesItem(r, ui.item) && isMaintenance(r)) && ds.recipes.length < ds.all.length;
  const maintOnly = mine.length === 0 && hiddenMaint;
  return { missing: here.length === 0, where, filter, maintOnly };
}
