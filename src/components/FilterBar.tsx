import { useState } from 'react';
import type { Dataset, UiState } from '../types';
import { availability } from '../lib/availability';
import { ItemIcon } from './ItemIcon';

interface FilterBarProps {
  ds: Dataset;
  ui: UiState;
  onFacility: (facility: number) => void;
  onLevel: (level: number) => void;
  onPickItem: (item: number | null) => void;
  onReset: () => void;
  onMaint: (include: boolean) => void;
}

export function FilterBar({ ds, ui, onFacility, onLevel, onPickItem, onReset, onMaint }: FilterBarProps) {
  const hiddenMaint = ds.all.length - ds.recipes.length;
  const hasCrafting = ds.facilities.map((_, i) => ds.recipes.some((r) => r.facility === i));
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = q
    ? ds.items
        .map((item, i) => ({ item, i }))
        .filter(({ item }) => item.ko.toLowerCase().includes(q) || item.en.toLowerCase().includes(q))
        .slice(0, 6)
    : [];
  return (
    <div className="filters" role="search" aria-label="Filters for every panel">
      <h2>Filters</h2>
      <label className="fld">
        <b>Crafting facility</b>
        <select value={ui.facility} onChange={(e) => onFacility(Number(e.target.value))}>
          <option value={-1}>All facilities</option>
          {ds.facilities.map((f, i) => (
            <option key={f.key} value={i}>
              {f.name}
              {!hasCrafting[i] && ds.all.some((r) => r.facility === i) ? ' (repair/enhance only)' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="fld">
        <b>Facility level</b>
        <div className="lv">
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <button key={l} type="button" className="chip" aria-pressed={ui.level === l} onClick={() => onLevel(l)}>
              {l ? `L${l}` : 'All'}
            </button>
          ))}
        </div>
      </div>
      <label className="fld maint" title="Ticked: all recipes are counted. Unticked: only recipes that craft something new." style={{ display: 'flex', flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <input type="checkbox" checked={ui.maint} onChange={(e) => onMaint(e.target.checked)} style={{ marginTop: 3 }} />
        <span>
          <b>Include repair &amp; enhance</b>
          <span className="sub" style={{ display: 'block' }}>
            {ui.maint ? `Counting all ${ds.all.length.toLocaleString()} recipes.` : `Crafting recipes only (${hiddenMaint.toLocaleString()} left out).`}
          </span>
        </span>
      </label>
      <div className="fld" style={{ position: 'relative' }}>
        <label htmlFor="item-search">
          <b>Select item</b>
        </label>
        <input
          id="item-search"
          type="search"
          placeholder="e.g. Iron Ingot, 철 주괴"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="res">
          {matches.map(({ item, i }) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                onPickItem(i);
                setQuery('');
              }}
            >
              <ItemIcon item={item} size={20} />
              {item.en} <span className="sub">{item.ko}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="selbox" aria-live="polite">
        {ui.item !== null ? (
          <>
            <ItemIcon item={ds.items[ui.item]} size={24} />
            <div>
              <div className="sub">Linked selection</div>
              <b>{ds.items[ui.item].en}</b>
            </div>
            <button type="button" className="chip" onClick={() => onPickItem(null)}>
              Clear
            </button>
          </>
        ) : (
          <ol className="howto">
            <li>Or click a cell, bar or node in a graph.</li>
          </ol>
        )}
      </div>
      {availability(ds, ui)?.missing && ui.item !== null && (
        <div className="warnline" role="status">
          <b>{ds.items[ui.item].en}</b> is not available at {availability(ds, ui)!.filter}.
          <button
            type="button"
            className="chip"
            onClick={() => {
              onFacility(-1);
              onLevel(0);
            }}
          >
            Show all facilities
          </button>
        </div>
      )}
      <button type="button" className="chip" onClick={onReset}>
        Reset filters
      </button>
    </div>
  );
}
