import { filterRecipes, involvesItem, isCraft, isUsed } from './select';
import type { Dataset, Indexes, UiState } from '../types';

export interface Finding {
  tag: string;
  text: string;
  /** what a designer should do or check about it */
  so: string;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Three plain-language takeaways that follow the current filters. */
export function computeFindings(ds: Dataset, ix: Indexes, ui: UiState): Finding[] {
  const out: Finding[] = [];
  const scoped = ds.recipes.filter((r) => involvesItem(r, ui.item));
  const cur = filterRecipes(scoped, ui);
  const item = ui.item !== null ? ds.items[ui.item].en : null;

  // 1. Where the designed content goes unused.
  const dead = ds.facilities.map(() => [0, 0, 0, 0, 0].map(() => [0, 0]));
  for (const r of scoped) if (isCraft(r)) dead[r.facility][r.level - 1][isUsed(r, ui.craftLog, ix) ? 0 : 1]++;
  let worst = { f: -1, l: 0, n: 0, all: 0 };
  dead.forEach((row, f) =>
    row.forEach((c, l) => {
      if (c[1] > worst.n) worst = { f, l: l + 1, n: c[1], all: c[0] + c[1] };
    }),
  );
  if (worst.f >= 0)
    out.push({
      tag: 'Gap',
      text: `${ds.facilities[worst.f].name} L${worst.l} has the most unused crafting recipes: ${worst.n.toLocaleString()} of ${worst.all.toLocaleString()} (${pct(worst.n, worst.all)}%)${item ? ` involving ${item}` : ''}.`,
      so: 'Repair and enhance recipes are counted separately. Check whether these outputs are meant as end products or need a use in later recipes.',
    });
  else out.push({ tag: 'Gap', text: 'No recipes match the current filters.', so: 'Loosen a filter to see results.' });

  // 2. The level that gates the most content (within the chosen facility).
  const pool = ui.facility >= 0 ? scoped.filter((r) => r.facility === ui.facility) : scoped;
  const byLevel = [1, 2, 3, 4, 5].map((l) => pool.filter((r) => r.level === l).length);
  const top = byLevel.indexOf(Math.max(...byLevel));
  if (!pool.length)
    out.push({
      tag: 'Gate',
      text: `No ${ui.facility >= 0 ? ds.facilities[ui.facility].name : ''} recipes involve ${item ?? 'this selection'}.`.replace('  ', ' '),
      so: 'Pick another facility or clear the item to see level gates.',
    });
  else
    out.push({
      tag: 'Gate',
      text: `L${top + 1} unlocks ${pct(byLevel[top], pool.length)}% of ${ui.facility >= 0 ? ds.facilities[ui.facility].name : 'all facility'} recipes (${byLevel[top].toLocaleString()} of ${pool.length.toLocaleString()}), the biggest single jump.`,
      so: `Pacing is decided here: players need L${top + 1} before most of this content opens.`,
    });

  // 3. Depth: the selected item, or the whole filtered set.
  if (ui.item !== null && ds.depth.has(ui.item)) {
    const [steps, start] = ds.depth.get(ui.item)!;
    out.push({
      tag: 'Depth',
      text: `${item} takes ${steps} crafting step${steps === 1 ? '' : 's'} from ${start} starting material${start === 1 ? '' : 's'}, and appears in ${scoped.length.toLocaleString()} recipes.`,
      so: steps >= 5 ? 'A long chain: check that its early materials are not a bottleneck.' : 'A short chain: easy to reach, so look at where it is consumed instead.',
    });
  } else {
    const made = new Set<number>();
    for (const r of cur) for (const o of r.outputs) if (ds.depth.has(o)) made.add(o);
    const steps = [...made].map((i) => ds.depth.get(i)![0]).sort((a, b) => a - b);
    if (steps.length) {
      const deepest = [...made].reduce((a, b) => (ds.depth.get(b)![0] > ds.depth.get(a)![0] ? b : a));
      out.push({
        tag: 'Depth',
        text: `The median item needs ${steps[Math.floor(steps.length / 2)]} steps; the deepest, ${ds.items[deepest].en}, needs ${steps[steps.length - 1]}.`,
        so: 'The deepest items are the first to check for tedious, multi-facility crafting.',
      });
    }
  }
  return out;
}
