import { useState } from 'react';

const TERMS: [string, string][] = [
  ['Facility', 'A crafting station, such as a Furnace or Anvil.'],
  ['Level (L1–L5)', 'How far a facility has been upgraded. Higher levels open more recipes.'],
  ['Recipe', 'One way to turn ingredients into an item at a facility and level.'],
  ['Unused recipe', 'A recipe whose result no other recipe uses as an ingredient.'],
  ['Repair & enhance', 'Recipes that give back the item they take. They are half of all recipes, so they are left out of every graph unless you tick the box in the filters.'],
  ['Crafting steps', 'How many recipes in a row it takes to make an item from raw materials.'],
  ['Raw material', 'An item that is not crafted from anything else.'],
  ['Linked selection', 'The item you picked. Every graph narrows to it.'],
];

/** A "?" button in the sidebar that lists the dashboard's terms in plain words. */
export function Glossary({ onTour }: { onTour: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="gloss">
      <button type="button" className="chip" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Glossary
      </button>
      <button type="button" className="chip" onClick={onTour}>
        Take the tour
      </button>
      {open && (
        <dl className="glosslist">
          {TERMS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
