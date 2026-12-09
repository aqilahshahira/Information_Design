import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndexes, parseDataset } from '../lib/dataset';
import { computeFlow } from '../lib/flow';
import { computeDecisions } from '../lib/decisions';
import { complexEquipment, groupEquipment } from '../lib/equipment';
import { dependencyTree, layoutTree, usageTree, type PathNode } from '../lib/path';
import { isUsed, parseCraftLog } from '../lib/select';
import type { RawDataset } from '../types';

const ds = parseDataset(JSON.parse(readFileSync('public/data/akkadia.json', 'utf8')) as RawDataset);
const ix = buildIndexes(ds);

describe('dataset', () => {
  it('has the expected catalog size', () => {
    expect(ds.recipes).toHaveLength(3701);
    expect(ds.items).toHaveLength(1536);
    expect(ds.facilities).toHaveLength(7);
    expect(ix.edges).toBe(7015);
  });
});

describe('computeFlow', () => {
  it('sends every recipe through the flow exactly once', () => {
    const flow = computeFlow(ds.recipes)!;
    for (const col of [0, 1, 2] as const) {
      const total = flow.nodes.filter((n) => n.col === col).reduce((a, n) => a + n.count, 0);
      expect(total).toBe(ds.recipes.length);
    }
  });
  it('returns null when there are no recipes', () => {
    expect(computeFlow([])).toBeNull();
  });
});

describe('equipment groups', () => {
  const eq = complexEquipment(ds, ds.recipes);
  const groups = groupEquipment(eq, ds);
  it('group counts add up and members match their group key', () => {
    expect(groups.reduce((a, g) => a + g.items.length, 0)).toBe(eq.length);
    for (const g of groups) for (const k of g.items) expect(ds.depth.get(k)!.slice(0, 2)).toEqual([g.steps, g.start]);
  });
  it('has no equipment with zero starting materials', () => {
    for (const k of eq) expect(ds.depth.get(k)![1]).toBeGreaterThan(0);
  });
});

describe('dependency tree', () => {
  const top = complexEquipment(ds, ds.recipes)[0];
  const tree = dependencyTree(top, ds);
  it('chosen recipes make the item and only use simpler ingredients', () => {
    const walk = (n: PathNode) => {
      if (n.children.length) {
        const r = ds.recipes[ds.bestRecipe.get(n.item)!];
        expect(r.outputs).toContain(n.item);
        for (const c of n.children) expect(c.step).toBeLessThan(n.step);
      }
      n.children.forEach(walk);
    };
    walk(tree.root);
  });
  it('longest chain length matches the step count', () => {
    expect(tree.chain.length - 1).toBe(ds.depth.get(top)![0]);
  });
  it('layout gives every leaf its own row', () => {
    const lay = layoutTree(tree.root);
    const leafYs = lay.nodes.filter((n) => !n.node.children.length).map((n) => n.y);
    expect(new Set(leafYs).size).toBe(leafYs.length);
  });
});

describe('usage tree', () => {
  it('lists exactly the equipment whose route uses the ingredient', () => {
    const eq = complexEquipment(ds, ds.recipes);
    const goldIngot = ds.items.findIndex((i) => i.en === 'Gold Ingot');
    const expected = eq.filter((k) => dependencyTree(k, ds).itemSet.has(goldIngot)).length;
    expect(expected).toBeGreaterThan(0);
    expect(usageTree(goldIngot, ds, new Set(eq)).count).toBe(expected);
  });
});

describe('review decisions follow the filters', () => {
  const none = { facility: -1, level: 0, item: null };
  it('unfiltered keeps the whole-game cards', () => {
    const d = computeDecisions(ds, ix, none);
    expect(d.filtered).toBe(false);
    expect(d.deepEquipment[0].steps).toBe(8);
    expect(d.levelGate.every((g) => g.lockedPct >= 50)).toBe(true);
  });
  it('a facility filter narrows every card to that facility and its scope', () => {
    const anvil = ds.facilities.findIndex((f) => f.name === 'Anvil');
    const d = computeDecisions(ds, ix, { ...none, facility: anvil });
    expect(d.levelGate.every((g) => g.facility === anvil)).toBe(true);
    expect(d.noRecipe).toBeGreaterThan(computeDecisions(ds, ix, none).noRecipe);
  });
  it('an item filter keeps only equipment whose route uses it', () => {
    const gold = ds.items.findIndex((i) => i.en === 'Gold Ingot');
    const d = computeDecisions(ds, ix, { ...none, item: gold });
    expect(d.itemLine?.asIngredient).toBeGreaterThan(0);
    for (const e of d.deepEquipment) expect(dependencyTree(e.item, ds).itemSet.has(gold)).toBe(true);
  });
});

describe('craft log', () => {
  const sample = ds.recipes[0];
  it('parses recipe_id,count rows and switches "used" to crafted', () => {
    const { log, matched } = parseCraftLog(`recipe_id,count\n${sample.id},3\nnot_a_recipe,9`, ds.recipes);
    expect(matched).toBe(1);
    expect(log).toEqual({ [sample.idx]: 3 });
    expect(isUsed(sample, log, ix)).toBe(true);
    expect(isUsed(ds.recipes[1], log, ix)).toBe(false);
  });
  it('counts rows when there is no count column', () => {
    const { log } = parseCraftLog(`${sample.id}\n${sample.id}`, ds.recipes);
    expect(log).toEqual({ [sample.idx]: 2 });
  });
  it('reports no match for unknown ids', () => {
    expect(parseCraftLog('recipe_id,count\nx,1', ds.recipes).log).toBeNull();
  });
});
