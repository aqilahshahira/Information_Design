import { useMemo } from 'react';
import { computeFindings } from '../lib/findings';
import type { Dataset, Indexes, UiState } from '../types';

export function FindingsStrip({ ds, ix, ui }: { ds: Dataset; ix: Indexes; ui: UiState }) {
  const f = useMemo(() => computeFindings(ds, ix, ui), [ds, ix, ui.facility, ui.level, ui.item, ui.craftLog]);
  return (
    <section id="pK" className="findings" aria-label="Key findings">
      <h2>Key findings</h2>
      <ul>
        {f.map((x) => (
          <li key={x.tag}>
            <b title={x.tag}>{({ Gap: 'Unused', Gate: 'Unlock', Depth: 'Chain' } as Record<string, string>)[x.tag] ?? x.tag}</b>
            <span>
              {x.text}
              <em>{x.so}</em>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
