import { useEffect, useMemo, useRef, useState } from 'react';
import type { PathNode } from '../lib/path';
import { PALETTE } from '../constants';
import { equipmentInScope, equipmentRoutes } from '../lib/equipment';
import { TYPE_EQUIPMENT } from '../constants';
import { layoutTree, layoutUsage, pathTo, pathToMatches, trimUsage, usageTree, usedBy } from '../lib/path';
import type { Dataset, UiState } from '../types';
import { DependencyTreeSvg } from './charts/DependencyTreeSvg';
import { UsageTreeSvg } from './charts/UsageTreeSvg';
import { Panel } from './Panel';

interface Props {
  ds: Dataset;
  ui: UiState;
  onItem: (item: number) => void;
}


/**
 * Q4, two graphs that share one scope. Scope = equipment whose crafting route matches every active
 * filter: the facility and level (any recipe on the route) and the selected item (anywhere on the route).
 */
function capRoot<T extends { children: T[] }>(n: T, max: number | null): T {
  return max !== null && n.children.length > max ? { ...n, children: n.children.slice(0, max) } : n;
}

export function EquipmentPanels({ ds, ui, onItem }: Props) {
  const [focus, setFocus] = useState(true);
  const [inspect, setInspect] = useState<number | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    setInspect(null);
    setOpen(new Set());
    setShowAll(false);
  }, [ui.item, ui.facility, ui.level]);
  const scroller = useRef<HTMLDivElement>(null);
  const { all, routes } = useMemo(() => equipmentRoutes(ds), [ds]);
  const equipment = useMemo(() => equipmentInScope(ds, ui), [ds, ui.facility, ui.level, ui.item]);
  /** an ingredient (not equipment) is selected: show everything that uses it */
  const usageMode = ui.item !== null && ds.items[ui.item].type !== TYPE_EQUIPMENT && inspect === null;
  const target =
    inspect !== null && equipment.includes(inspect)
      ? inspect
      : ui.item !== null && equipment.includes(ui.item)
        ? ui.item
        : (equipment[0] ?? null);
  const usage = useMemo(
    () => (usageMode && ui.item !== null ? usageTree(ui.item, ds, new Set(equipment)) : null),
    [usageMode, ui.item, ds, equipment],
  );
  const usageView = useMemo(() => (usage ? capRoot(trimUsage(usage, open, showAll ? null : 5), showAll ? null : 8) : null), [usage, open, showAll]);
  const usageLayout = useMemo(() => (usageView ? layoutUsage(usageView) : null), [usageView]);
  const usageBox = useRef<HTMLDivElement>(null);
  /** the root sits in the middle of a tall tree: scroll it into view */
  useEffect(() => {
    const box = usageBox.current;
    const root = usageLayout?.nodes.find((n) => n.node.depth === 0);
    if (box && root && box.scrollTo) box.scrollTo({ left: 0, top: Math.max(0, root.y - 190) });
  }, [usageLayout]);
  const tree = target === null ? null : routes.get(target)!;
  const filterOn = ui.facility >= 0 || ui.level > 0;
  /** crafts on this route that match the facility/level filter, with the nodes above them */
  const fm = useMemo(
    () =>
      tree && filterOn
        ? pathToMatches(
            tree.root,
            (n) => n.facility !== undefined && (ui.facility < 0 || n.facility === ui.facility) && (ui.level === 0 || n.level === ui.level),
          )
        : null,
    [tree, filterOn, ui.facility, ui.level],
  );
  const hits = useMemo(() => {
    const h = tree ? pathTo(tree.root, ui.item) : new Set<PathNode>();
    return fm ? new Set([...h, ...fm.keep]) : h;
  }, [tree, ui.item, fm]);
  const layout = useMemo(() => (tree ? layoutTree(tree.root, focus, hits) : null), [tree, focus, hits]);
  const feeds = tree && ui.item !== null && target !== ui.item ? usedBy(tree.root, ui.item) : [];
  /** bring the selected ingredient into view inside the tree */
  useEffect(() => {
    const box = scroller.current;
    const node = box?.querySelector('[aria-pressed="true"]');
    if (!box || !node || !box.scrollTo) return;
    const b = box.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    box.scrollTo({ left: Math.max(0, r.left - b.left + box.scrollLeft - 120), top: Math.max(0, r.top - b.top + box.scrollTop - b.height / 2 + 20) });
  }, [target, ui.item, focus]);
  const name = (i: number) => ds.items[i].en;
  const filters = [
    ui.facility >= 0 ? ds.facilities[ui.facility].name : null,
    ui.level ? `L${ui.level}` : null,
    ui.item !== null ? name(ui.item) : null,
  ].filter(Boolean);
  const scope = (
    <div className="sub scope" title={filters.length ? `Route uses ${filters.join(' · ')}` : 'No filters'}>
      {equipment.length} / {all.length} equipment{filters.length ? ` · ${filters.join(' · ')}` : ''}
    </div>
  );

  if (usageMode && ui.item !== null && usage && usageLayout)
    return (
      <Panel
        id="pD"
        title={`Which equipment uses ${name(ui.item)}?`}
        why="Usage tree: the selected ingredient on the left, everything built from it to the right, ending in equipment. Press an equipment box to see its dependency tree."
      >
        {usage.count ? (
          <>
            <p className="sumline">
              <b>{usage.count}</b> equipment use <b>{name(ui.item)}</b>
            </p>
            <div className="leg" style={{ marginBottom: 4 }}>
              <span>
                <i style={{ background: 'var(--acc)' }} />
                Equipment (press to open)
              </span>
              <span>
                <i style={{ background: PALETTE[0] }} />
                Other items, colored by facility
              </span>
              <span>
                <i style={{ background: 'var(--blue)' }} />
                Selected ingredient
              </span>
            </div>
            <div className="seg" role="group" aria-label="Usage tree detail" style={{ marginBottom: 4 }}>
              <button type="button" aria-pressed={!showAll} onClick={() => setShowAll(false)}>
                Biggest branches
              </button>
              <button type="button" aria-pressed={showAll} onClick={() => setShowAll(true)}>
                All {usage.count} equipment
              </button>
            </div>
            <div className={showAll ? 'tree-scroll tall' : 'tree-fit u'} ref={usageBox} tabIndex={0} aria-label={`Equipment that uses ${name(ui.item)}`}>
              <UsageTreeSvg
                ds={ds}
                layout={usageLayout}
                label={`Usage tree of ${name(ui.item)}`}
                fit={!showAll}
                onInspect={setInspect}
                onToggle={(item) => setOpen((o) => new Set(o).add(item))}
              />
            </div>
          </>
        ) : (
          <div className="sub">No equipment uses {name(ui.item)} with the current facility and level.</div>
        )}
      </Panel>
    );

  return (
    <>
      <Panel
        id="pD"
        title={target !== null ? `Why is it complex? Dependency tree: ${name(target)}` : 'Why is it complex? Dependency tree'}
        why="Dependency tree of the selected equipment: finished item on the left, starting materials on the right."
      >
        {tree && layout && target !== null ? (
          <>
            {inspect !== null && ui.item !== null && (
              <button type="button" className="chip" style={{ marginBottom: 6 }} onClick={() => setInspect(null)}>
                ← All equipment using {name(ui.item)}
              </button>
            )}
            {scope}
            <p className="sumline">
              <b>{ds.depth.get(target)![0]}</b> steps · <b>{tree.facilities.length}</b> facilities · up to <b>L{tree.maxLevel}</b> ·{' '}
              <b>{tree.startingItems.length}</b> starting materials
              {fm && (
                <span style={{ color: 'var(--org-c)' }}>
                  {' '}
                  · <b>{fm.matched.size}</b> crafts match {[ui.facility >= 0 ? ds.facilities[ui.facility].name : null, ui.level ? `L${ui.level}` : null].filter(Boolean).join(' ')}
                </span>
              )}
            </p>
 {ui.item !== null && target !== ui.item && (
              <p className="sumline" style={{ color: 'var(--blue)' }}>
                <b>{name(ui.item)}</b> {feeds.length ? <>feeds {feeds.map(name).join(', ')} in this tree</> : 'is not in this tree'}
              </p>
            )}
            <div className="sub chain" style={{ marginBottom: 4 }}>
              <b>Longest chain:</b>{' '}
              {tree.chain.map((k, i) => (
                <span key={i}>
                  {i > 0 && ' → '}
                  <b style={{ color: 'var(--acc)' }}>{name(k)}</b>
                </span>
              ))}
            </div>
            <div className="leg" style={{ marginBottom: 4 }}>
              {tree.facilities.map((f) => (
                <span key={f}>
                  <i style={{ background: PALETTE[f % PALETTE.length] }} />
                  {ds.facilities[f].name}
                </span>
              ))}
              <span>
                <i style={{ background: 'var(--bar)' }} />
                Start (dashed)
              </span>
              <span>
                <i style={{ background: 'var(--acc)' }} />
                Longest
              </span>
              <span>
                <i style={{ background: 'var(--blue)' }} />
                Route to selected item
              </span>
              {fm && (
                <span>
                  <i style={{ background: 'var(--org-c)' }} />
                  Matches facility / level filter
                </span>
              )}
            </div>
            <div className="seg" role="group" aria-label="Tree detail" style={{ marginBottom: 4 }}>
              <button type="button" aria-pressed={focus} onClick={() => setFocus(true)}>
                Longest chain
              </button>
              <button type="button" aria-pressed={!focus} onClick={() => setFocus(false)}>
                Full tree
              </button>
            </div>
            <div className={focus ? 'tree-fit' : 'tree-scroll'} ref={scroller} tabIndex={0} aria-label={`Dependency tree of ${name(target)}`}>
              <DependencyTreeSvg ds={ds} layout={layout} label={`Dependency tree of ${name(target)}`} selected={ui.item} filter={fm} fit={focus} onSelect={onItem} />
            </div>
          </>
        ) : (
          <div className="sub">Choose equipment on the left to see its tree.</div>
        )}
      </Panel>
    </>
  );
}
