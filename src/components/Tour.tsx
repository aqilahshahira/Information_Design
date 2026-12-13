import { useEffect, useState } from 'react';

const STEPS: { target: string; title: string; text: string }[] = [
  { target: '.filters', title: 'Start with the filters', text: 'Pick a facility, a level, or search for an item. Every graph follows what you pick here.' },
  { target: '#pA', title: '1 · Heatmap: where is content unused?', text: 'Each cell is one facility and level, showing unused recipes / all recipes. Darker orange means more unused. Click a cell to filter everything.' },
  { target: '#pB', title: '2 · Ingredients: which matter most?', text: 'Ranks items by how many recipes use them. Long bars are hub materials. The colour strip on top shows how many items are never used.' },
  { target: '#pG', title: '3 · Depth: how many steps to craft?', text: 'Each bar groups items by crafting steps from raw materials. Orange is the group your selected item is in. Click a bar to list its items.' },
  { target: '#pC', title: '4 · Network: what does it link to?', text: 'The selected item in the middle: what it is made from on the left, what it is used to make on the right. Click any node to select it.' },
  { target: '#pH', title: '5 · Unlock: when does content open?', text: 'One line per facility: the share of its recipes available by each level. A steep jump means one level gates a lot of content.' },
  { target: '#pD', title: '6 · Tree: why is it complex?', text: 'The full crafting chain of a piece of equipment, from the finished item down to raw materials. Pick an ingredient to see which equipment uses it.' },
  { target: '.pages', title: 'Then open Insights', text: 'Insights turns the graphs into a short list of things worth reviewing, with a button to jump back to each graph.' },
];

/** A four-step skippable walkthrough; it outlines the part of the page each step talks about. */
export function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const [top, setTop] = useState(false);
  const step = STEPS[i];
  useEffect(() => {
    const el = document.querySelector(step.target);
    el?.classList.add('tour-hl');
    el?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    /* keep the card off the highlighted graph: top of the screen when the graph sits low */
    const t = window.setTimeout(() => {
      const r = el?.getBoundingClientRect();
      setTop(!!r && r.bottom > window.innerHeight - 260 && r.top > 120);
    }, 700);
    return () => {
      window.clearTimeout(t);
      el?.classList.remove('tour-hl');
    };
  }, [step.target]);
  return (
    <div className={`tour${top ? ' top' : ''}`} role="dialog" aria-label="Quick tour">
      <div className="sub">
        Step {i + 1} of {STEPS.length}
      </div>
      <b>{step.title}</b>
      <p>{step.text}</p>
      <div className="tourbtns">
        <button type="button" className="chip" onClick={onClose}>
          Skip
        </button>
        {i > 0 && (
          <button type="button" className="chip" onClick={() => setI(i - 1)}>
            Back
          </button>
        )}
        <button type="button" className="chip on" onClick={() => (i + 1 < STEPS.length ? setI(i + 1) : onClose())}>
          {i + 1 < STEPS.length ? 'Next' : 'Done'}
        </button>
      </div>
    </div>
  );
}
