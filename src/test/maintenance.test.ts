import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndexes, parseDataset, scopeDataset } from '../lib/dataset';
import { isUsed, ingredientCounts, topN } from '../lib/select';
import { isMaintenance } from '../lib/network';
import type { RawDataset } from '../types';

const full = parseDataset(JSON.parse(readFileSync('public/data/akkadia.json', 'utf8')) as RawDataset);

describe('repair and enhance recipes', () => {
  it('are half of the data and are left out of the default view', () => {
    const maint = full.all.filter(isMaintenance).length;
    expect(full.all.length).toBe(3701);
    expect(maint).toBe(1836);
    const ds = scopeDataset(full, false);
    expect(ds.recipes.length).toBe(3701 - 1836);
    expect(ds.all.length).toBe(3701);
    expect(ds.recipes.some(isMaintenance)).toBe(false);
  });
  it('can be included again, and recipe indexes keep pointing into the full list', () => {
    const ds = scopeDataset(full, true);
    expect(ds.recipes.length).toBe(3701);
    const lean = scopeDataset(full, false);
    for (const r of lean.recipes) expect(lean.all[r.idx]).toBe(r);
  });
  it('do not make Iron Ingot the top ingredient', () => {
    const iron = full.items.findIndex((i) => i.en === 'Iron Ingot');
    const withM = ingredientCounts(scopeDataset(full, true).recipes);
    const noM = ingredientCounts(scopeDataset(full, false).recipes);
    expect(withM.get(iron)).toBe(626);
    expect(noM.get(iron)).toBe(86);
    expect(topN(withM, 1)[0][0]).toBe(iron);
    expect(full.items[topN(noM, 1)[0][0]].en).toBe('Guardian Alloy');
  });
  it('are not what makes Anvil L5 look unused', () => {
    const anvil = full.facilities.findIndex((f) => f.name === 'Anvil');
    const ds = scopeDataset(full, false);
    const here = ds.recipes.filter((r) => r.facility === anvil && r.level === 5);
    expect(here.length).toBeLessThan(20);
    const heavy = full.all.filter((r) => r.facility === anvil && r.level === 5 && isMaintenance(r)).length;
    expect(heavy).toBeGreaterThan(800);
    const ix = buildIndexes(ds);
    const unused = ds.recipes.filter((r) => !isUsed(r, null, ix)).length;
    expect(unused).toBeGreaterThan(0);
    expect(unused).toBeLessThan(ds.recipes.length);
  });
});

describe('kept in the data but counted apart', () => {
  it('never marks a craft recipe as used because of a repair or enhance recipe', () => {
    const all = scopeDataset(full, true);
    const lean = scopeDataset(full, false);
    const ixAll = buildIndexes(all);
    const ixLean = buildIndexes(lean);
    const craft = all.recipes.filter((r) => !isMaintenance(r));
    expect(craft.length).toBe(1865);
    const same = craft.every((r) => isUsed(r, null, ixAll) === isUsed(r, null, ixLean));
    expect(same).toBe(true);
    expect(craft.filter((r) => isUsed(r, null, ixAll)).length).toBe(1074);
  });
  it('splits Iron Ingot into 86 crafting and 540 maintenance recipes', () => {
    const iron = full.items.findIndex((i) => i.en === 'Iron Ingot');
    const uses = full.all.filter((r) => r.inputs.some(([k]) => k === iron));
    expect(uses.filter((r) => !isMaintenance(r)).length).toBe(86);
    expect(uses.filter(isMaintenance).length).toBe(540);
  });
});
