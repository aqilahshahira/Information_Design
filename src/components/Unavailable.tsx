import { useContext } from 'react';
import type { Dataset, UiState } from '../types';
import { MaintContext } from '../maintContext';
import { availability } from '../lib/availability';

/** Shown in place of an empty graph: says the item is not available under the current filter and where it is. */
export function Unavailable({ ds, ui, className = 'empty warn' }: { ds: Dataset; ui: UiState; className?: string }) {
  const setMaint = useContext(MaintContext);
  const a = availability(ds, ui);
  if (!a || !a.missing || ui.item === null) return null;
  const name = ds.items[ui.item].en;
  return (
    <div className={className} role="status">
      <b>{name}</b> is not available at <b>{a.filter}</b>.{' '}
      {a.maintOnly ? (
        <>
          It only has repair and enhance recipes, which give back the same item and are left out by default.{' '}
          <button type="button" className="chip" onClick={() => setMaint(true)}>
            Include them
          </button>
        </>
      ) : a.where ? (
        <>
          It appears in: {a.where}. Change the facility or level filter to see it.
        </>
      ) : (
        <>It is not in any recipe.</>
      )}
    </div>
  );
}
