import { useEffect, useMemo, useRef, useState } from 'react';
import type { PathNode } from '../lib/path';
import { PALETTE } from '../constants';
import { equipmentInScope, equipmentRoutes } from '../lib/equipment';
import { filterRecipes, involvesItem } from '../lib/select';
import { TYPE_EQUIPMENT } from '../constants';
import { layoutTree, layoutUsage, pathTo, pathToMatches, trimUsage, usageTree, usedBy } from '../lib/path';
import type { Dataset, UiState } from '../types';
import { DependencyTreeSvg } from './charts/DependencyTreeSvg';
import { UsageTreeSvg } from './charts/UsageTreeSvg';
import { Panel } from './Panel';
import { Unavailable } from './Unavailable';
import { availability } from '../lib/availability';

interface Props {
  ds: Dataset;
  ui: UiState;
  onItem: (item: number) => void;
  onShowAll?: () => void;
}


/**
 * Q4, two graphs that share one scope. Scope = equipment whose crafting route matches every active
 * filter: the facility and level (any recipe on the route) and the selected item (anywhere on the route).
 */
function capRoot<T extends { children: T[] }>(n: T, max: number | null): T {
  return max !== null && n.children.length > max ? { ...n, children: n.children.slice(0, max) } : n;
}

export function EquipmentPanels({ ds, ui, onItem, onShowAll }: Props) {
  const [focus, setFocus] = useState(true);
  const [inspect, setInspect] = useState<number | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [uz, setUz] = useState(1);
  const [upan, setUpan] = useState({ x: 0, y: 0 });
  const udrag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const uclamp = (v: number) => Math.min(4, Math.max(0.5, v));
  useEffect(() => {
    setUz(1);
    setUpan({ x: 0, y: 0 });
  }, [ui.item, showAll]);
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
  /** the selected equipment has a route, but none of its crafting steps match the facility/level filter */
  const outsideFilter =
    inspect === null && ui.item !== null && routes.has(ui.item) && !equipment.includes(ui.item) && (ui.facility >= 0 || ui.level > 0);
  const target =
    inspect !== null && equipment.includes(inspect)
      ? inspect
      : ui.item !== null && (equipment.includes(ui.item) || outsideFilter)
        ? ui.item
        : (equipment[0] ?? null);
  /** equipment that match the facility/level filter (the selected ingredient need not be on its easiest route) */
  const usageScope = useMemo(() => new Set(equipmentInScope(ds, { ...ui, item: null })), [ds, ui.facility, ui.level]);
  const usage = useMemo(
    () => (usageMode && ui.item !== null ? usageTree(ui.item, ds, usageScope) : null),
    [usageMode, ui.item, ds, usageScope],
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
      tree && filterOn && !outsideFilter
        ? pathToMatches(
            tree.root,
            (n) => n.facility !== undefined && (ui.facility < 0 || n.facility === ui.facility) && (ui.level === 0 || n.level === ui.level),
          )
        : null,
    [tree, filterOn, outsideFilter, ui.facility, ui.level],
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
  const filterText = [ui.facility >= 0 ? ds.facilities[ui.facility].name : '', ui.level ? `L${ui.level}` : ''].filter(Boolean).join(' ') || 'the current filter';
  /** equipment that use the selected ingredient anywhere, ignoring the facility and level filter */
  const elsewhere = useMemo(
    () => (usageMode && ui.item !== null && usage && !usage.count ? usageTree(ui.item, ds, new Set(all)).count : 0),
    [usageMode, ui.item, usage, ds, all],
  );
  /** non-equipment items made directly from the selected ingredient (any facility) */
  const madeInto = useMemo(() => {
    if (!usageMode || ui.item === null) return [] as number[];
    const out = new Set<number>();
    for (const r of ds.recipes) {
      if (r.id.startsWith('repair_') || r.id.startsWith('enhance_')) continue;
      if (r.inputs.some(([k]) => k === ui.item)) r.outputs.forEach((o) => o !== ui.item && out.add(o));
    }
    return [...out];
  }, [usageMode, ui.item, ds]);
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
        title={`Used by equipment: ${name(ui.item)}`}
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
            <div className="zoom" style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, margin: '0 0 4px' }}>
              <button type="button" aria-label="Zoom out" onClick={() => setUz((v) => uclamp(v / 1.25))}>−</button>
              <button type="button" aria-label="Reset zoom" onClick={() => { setUz(1); setUpan({ x: 0, y: 0 }); }}>{Math.round(uz * 100)}%</button>
              <button type="button" aria-label="Zoom in" onClick={() => setUz((v) => uclamp(v * 1.25))}>+</button>
            </div>
            <div className={showAll ? 'tree-scroll tall' : 'tree-fit u'} ref={usageBox} tabIndex={0} aria-label={`Equipment that uses ${name(ui.item)}`}
              style={!showAll ? { cursor: uz !== 1 || upan.x || upan.y ? 'grab' : undefined, touchAction: 'none' } : undefined}
              onPointerDown={(e) => {
                if (showAll) return;
                udrag.current = { x: e.clientX, y: e.clientY, px: upan.x, py: upan.y, moved: false };
              }}
              onPointerMove={(e) => {
                const d = udrag.current;
                if (showAll || !d || e.buttons !== 1) return;
                const dx = e.clientX - d.x;
                const dy = e.clientY - d.y;
                if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
                if (d.moved) setUpan({ x: d.px + dx, y: d.py + dy });
              }}
              onPointerUp={() => {
                setTimeout(() => (udrag.current = null), 0);
              }}
              onClickCapture={(e) => {
                if (udrag.current?.moved) {
                  e.stopPropagation();
                  e.preventDefault();
                }
              }}
            >
              <div style={showAll ? { zoom: uz } : { width: '100%', height: '100%', transform: `translate(${upan.x}px, ${upan.y}px) scale(${uz})`, transformOrigin: '0% 50%' }}>
              <UsageTreeSvg
                ds={ds}
                layout={usageLayout}
                label={`Usage tree of ${name(ui.item)}`}
                fit={!showAll}
                onInspect={setInspect}
                onToggle={(item) => setOpen((o) => new Set(o).add(item))}
              />
              </div>
            </div>
          </>
        ) : (
          <>
            <Unavailable ds={ds} ui={ui} className="empty warn" />
            {!availability(ds, ui)?.missing && (
              <div className="empty warn" role="status">
                No equipment is built from <b>{name(ui.item)}</b> at <b>{filterText}</b>.{' '}
                {madeInto.length > 0 && (
                  <>
                    It is used to make other items, such as {madeInto.slice(0, 3).map((i) => name(i)).join(', ')}
                    {madeInto.length > 3 ? ` and ${madeInto.length - 3} more` : ''} (see the link graph).{' '}
                  </>
                )}
                {elsewhere > 0
                  ? `${elsewhere} equipment use it at other facilities or levels. `
                  : madeInto.length > 0
                    ? 'No equipment is made from it at any facility. '
                    : 'It is not used in any recipe. '}
                {elsewhere > 0 && onShowAll && (
                  <button type="button" className="chip" onClick={onShowAll}>
                    Show all facilities
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </Panel>
    );

  return (
    <>
      <Panel
        id="pD"
        title={target !== null ? `Crafting dependency tree: ${name(target)}` : 'Crafting dependency tree'}
        why="Dependency tree of the selected equipment: finished item on the left, starting materials on the right."
      >
        {tree && layout && target !== null ? (
          <>
            {inspect !== null && ui.item !== null && (
              <button type="button" className="chip" style={{ marginBottom: 6 }} onClick={() => setInspect(null)}>
                ← All equipment using {name(ui.item)}
              </button>
            )}
            {outsideFilter && ui.item !== null && (
              <div className="empty warn" role="status">
                {(() => {
                  const here = filterRecipes(ds.recipes.filter((r) => involvesItem(r, ui.item)), ui);
                  const kinds = [...new Set(here.map((r) => r.id.split('_')[0]))];
                  const loops = here.length > 0 && kinds.every((k) => k === 'repair' || k === 'enhance');
                  const at = [ui.facility >= 0 ? ds.facilities[ui.facility].name : '', ui.level ? `L${ui.level}` : ''].filter(Boolean).join(' ');
                  const route = [...tree.stages]
                    .map((s) => `${ds.facilities[Math.floor(s / 10)].name} L${s % 10}`)
                    .join(', ');
                  return (
                    <>
                      <b>{name(ui.item)}</b> is not crafted at <b>{at}</b>.{' '}
                      {loops
                        ? `There it only has ${kinds.join(' / ')} recipes, which return the same item, so they are not steps on its crafting route. `
                        : here.length === 0
                          ? 'It has no recipe there. '
                          : 'None of its crafting steps are there. '}
                      Its route runs through: {route}.{' '}
                      {onShowAll && (
                        <button type="button" className="chip" onClick={onShowAll}>
                          Show all facilities
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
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
                Start
              </span>
              <span>
                <i style={{ background: 'var(--acc)' }} />
                Longest
              </span>
              <span>
                <i style={{ background: 'var(--blue)' }} />
                Selected route
              </span>
              {fm && (
                <span>
                  <i style={{ background: 'var(--org-c)' }} />
                  Matches filter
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
          <div className="empty warn" role="status">
            {equipment.length === 0 ? (
              <>
                No equipment has a crafting step at <b>{filterText}</b>
                {ui.item !== null && (
                  <>
                    {' '}
                    that involves <b>{name(ui.item)}</b>
                  </>
                )}
                . Repair and enhance recipes do not count as crafting steps.{' '}
                {onShowAll && (
                  <button type="button" className="chip" onClick={onShowAll}>
                    Show all facilities
                  </button>
                )}
              </>
            ) : (
              'Choose equipment to see its dependency tree.'
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
