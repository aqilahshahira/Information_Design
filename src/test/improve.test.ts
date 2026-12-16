import { describe, expect, it } from 'vitest';
import { decodeHash, encodeHash } from '../lib/urlState';

describe('url state', () => {
  const max = { facilities: 7, items: 1536 };
  it('round-trips the shared filters', () => {
    const s = { facility: 2, level: 3, item: 123, maint: false };
    expect(decodeHash(encodeHash(s), max)).toEqual(s);
    const m = { ...s, maint: true };
    expect(decodeHash(encodeHash(m), max)).toEqual(m);
  });
  it('is empty when nothing is filtered', () => {
    expect(encodeHash({ facility: -1, level: 0, item: null })).toBe('');
  });
  it('ignores junk and out-of-range values', () => {
    expect(decodeHash('#f=99&l=9&i=abc', max)).toEqual({ facility: -1, level: 0, item: null, maint: true });
  });
});

import { readFileSync } from 'node:fs';
import { buildIndexes, parseDataset } from '../lib/dataset';
import { computeFindings } from '../lib/findings';
import type { RawDataset, UiState } from '../types';

describe('computeFindings', () => {
  const ds = parseDataset(JSON.parse(readFileSync('public/data/akkadia.json', 'utf8')) as RawDataset);
  const ix = buildIndexes(ds);
  const base: UiState = { facility: -1, level: 0, item: null, networkLimit: 8, craftLog: null, measure: 'recipes', view: 'item', showUnused: false, maint: false };

  it('gives gap, gate and depth findings, each with advice', () => {
    const f = computeFindings(ds, ix, base);
    expect(f.map((x) => x.tag)).toEqual(['Gap', 'Gate', 'Depth']);
    expect(f.every((x) => x.so.length > 10)).toBe(true);
  });
  it('names the selected item and follows it', () => {
    const item = ds.items.findIndex((i) => i.en === 'Gold Ingot');
    const f = computeFindings(ds, ix, { ...base, item });
    expect(f[2].text).toMatch(/Gold Ingot takes \d+ crafting steps?/);
  });
  it('still answers when no recipe matches', () => {
    const f = computeFindings(ds, ix, { ...base, facility: 3, level: 5, item: ds.items.findIndex((i) => i.en === 'Gold Ingot') });
    expect(f.map((x) => x.tag)).toEqual(['Gap', 'Gate', 'Depth']);
  });
});

import { availability } from '../lib/availability';

describe('availability', () => {
  const ds = parseDataset(JSON.parse(readFileSync('public/data/akkadia.json', 'utf8')) as RawDataset);
  it('is null without a selected item', () => {
    expect(availability(ds, { facility: 2, level: 3, item: null })).toBeNull();
  });
  it('says where an item exists when the filter hides it', () => {
    const item = ds.items.findIndex((i) => i.en === 'Stem Warped');
    const a = availability(ds, { facility: 2, level: 3, item })!;
    expect(a.missing).toBe(true);
    expect(a.filter).toBe('Enhancement Table L3');
    expect(a.where.length).toBeGreaterThan(0);
  });
  it('is not missing when no facility is filtered', () => {
    const item = ds.items.findIndex((i) => i.en === 'Iron Ingot');
    expect(availability(ds, { facility: -1, level: 0, item })!.missing).toBe(false);
  });
});
