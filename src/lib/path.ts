import type { Dataset } from '../types';

/** One item in an equipment's dependency tree. */
export interface PathNode {
  item: number;
  /** quantity needed by the parent recipe */
  qty: number;
  /** distance from the finished item (0 = the root) */
  depth: number;
  /** crafting steps below this item on its easiest route (0 = starting material) */
  step: number;
  /** recipe used to make it (absent for starting materials) */
  facility?: number;
  level?: number;
  /** why the tree stops here: no recipe, only reverse recipes, or the safety limit */
  start: 'raw' | 'base' | 'cut' | null;
  /** on the longest chain, the one that decides the step count */
  critical: boolean;
  children: PathNode[];
}

export interface DependencyTree {
  root: PathNode;
  /** nodes drawn (the same item can appear under several parents) */
  nodes: number;
  distinct: number;
  facilities: number[];
  maxLevel: number;
  startingItems: number[];
  /** facility × 10 + level of every recipe used in the tree */
  stages: Set<number>;
  /** every distinct item in the tree */
  itemSet: Set<number>;
  /** items on the longest chain, finished item first */
  chain: number[];
  truncated: boolean;
}

const MAX_NODES = 300;

/**
 * Expands the easiest route of an item into a tree: each item points to the recipe chosen for it,
 * and each recipe's ingredients are its children. The chosen recipe only uses ingredients with
 * fewer steps, so the tree can never loop. It stops at raw items (no recipe) and at base items
 * (only reverse recipes such as ingot ↔ block).
 */
export function dependencyTree(rootItem: number, ds: Dataset): DependencyTree {
  let count = 0;
  let truncated = false;
  const build = (item: number, qty: number, depth: number): PathNode => {
    count++;
    const node: PathNode = {
      item,
      qty,
      depth,
      step: ds.depth.get(item)?.[0] ?? 0,
      start: null,
      critical: false,
      children: [],
    };
    const recipeIdx = ds.bestRecipe.get(item);
    if (recipeIdx === undefined || ds.base.has(item)) {
      node.start = ds.base.has(item) ? 'base' : 'raw';
      return node;
    }
    if (count > MAX_NODES) {
      truncated = true;
      node.start = 'cut';
      return node;
    }
    const recipe = ds.recipes[recipeIdx];
    node.facility = recipe.facility;
    node.level = recipe.level;
    node.children = recipe.inputs.map(([k, q]) => build(k, q, depth + 1));
    return node;
  };
  const root = build(rootItem, 1, 0);

  const chain: number[] = [];
  for (let n: PathNode | undefined = root; n; ) {
    n.critical = true;
    chain.push(n.item);
    n = n.children.reduce<PathNode | undefined>((best, c) => (!best || c.step > best.step ? c : best), undefined);
  }

  const items = new Set<number>();
  const facilities = new Set<number>();
  const starting = new Set<number>();
  const stages = new Set<number>();
  let maxLevel = 0;
  const walk = (n: PathNode) => {
    items.add(n.item);
    if (n.facility !== undefined) {
      facilities.add(n.facility);
      stages.add(n.facility * 10 + (n.level ?? 0));
    }
    if (n.level) maxLevel = Math.max(maxLevel, n.level);
    if (n.start === 'raw' || n.start === 'base') starting.add(n.item);
    n.children.forEach(walk);
  };
  walk(root);

  return {
    root,
    nodes: count,
    distinct: items.size,
    facilities: [...facilities].sort((a, b) => a - b),
    maxLevel,
    startingItems: [...starting],
    itemSet: items,
    stages,
    chain,
    truncated,
  };
}

export interface LaidNode {
  node: PathNode;
  /** on a route from the finished item to the selected item */
  hit: boolean;
  /** inputs hidden because the branch is collapsed */
  folded: number;
  x: number;
  y: number;
}
export interface LaidLink {
  from: LaidNode;
  to: LaidNode;
  critical: boolean;
  hit: boolean;
}
export interface TreeLayout {
  nodes: LaidNode[];
  links: LaidLink[];
  width: number;
  height: number;
}

export const TREE_BOX = { nodeW: 168, nodeH: 40, colGap: 22, rowGap: 8 };

/** Left-to-right layout (focus = fold branches off the longest chain): columns by tree depth, one row per leaf, parents centred on their children. */
/** Nodes that are the item, or have it somewhere below them. */
export function pathTo(root: PathNode, item: number | null): Set<PathNode> {
  const hit = new Set<PathNode>();
  if (item === null) return hit;
  const walk = (n: PathNode): boolean => {
    let found = n.item === item;
    for (const c of n.children) if (walk(c)) found = true;
    if (found) hit.add(n);
    return found;
  };
  walk(root);
  return hit;
}

/** Nodes accepted by `test`, plus every ancestor of them (so the route down to each match stays visible). */
export function pathToMatches(root: PathNode, test: (n: PathNode) => boolean): { matched: Set<PathNode>; keep: Set<PathNode> } {
  const matched = new Set<PathNode>();
  const keep = new Set<PathNode>();
  const walk = (n: PathNode): boolean => {
    let found = test(n);
    if (found) matched.add(n);
    for (const c of n.children) if (walk(c)) found = true;
    if (found) keep.add(n);
    return found;
  };
  walk(root);
  return { matched, keep };
}

/** Names of the items in this tree that use `item` as an ingredient. */
export function usedBy(root: PathNode, item: number | null): number[] {
  const out = new Set<number>();
  const walk = (n: PathNode) => {
    if (item !== null && n.children.some((c) => c.item === item)) out.add(n.item);
    n.children.forEach(walk);
  };
  walk(root);
  return [...out];
}

export function layoutTree(
  root: PathNode,
  focus = false,
  hits: Set<PathNode> = new Set(),
  box: typeof TREE_BOX = TREE_BOX,
): TreeLayout {
  const { nodeW, nodeH, colGap, rowGap } = box;
  const rowH = nodeH + rowGap;
  const nodes: LaidNode[] = [];
  const links: LaidLink[] = [];
  let row = 0;
  let maxDepth = 0;
  const place = (n: PathNode): LaidNode => {
    maxDepth = Math.max(maxDepth, n.depth);
    const shown = focus ? n.children.filter((c) => c.critical || hits.has(c)) : n.children;
    const fold = n.children.length - shown.length;
    const kids = shown.map(place);
    const y = kids.length ? (kids[0].y + kids[kids.length - 1].y) / 2 : row++ * rowH;
    const laid: LaidNode = { node: n, hit: hits.has(n), folded: fold, x: n.depth * (nodeW + colGap), y };
    nodes.push(laid);
    kids.forEach((k) => links.push({ from: laid, to: k, critical: n.critical && k.node.critical, hit: laid.hit && k.hit }));
    return laid;
  };
  place(root);
  return { nodes, links, width: maxDepth * (nodeW + colGap) + nodeW, height: Math.max(1, row) * rowH - rowGap };
}

export const USAGE_BOX = { nodeW: 206, nodeH: 28, colGap: 30, rowGap: 4 };

/** One item on the "who uses this ingredient" tree. */
export interface UsageNode {
  item: number;
  depth: number;
  equipment: boolean;
  /** equipment at or below this node */
  count: number;
  children: UsageNode[];
  /** set when the branch is folded: equipment hidden below it */
  hidden?: number;
}

const consumersCache = new WeakMap<Dataset, Map<number, number[]>>();
/** item -> items made from it directly in any crafting recipe (repair and enhance recipes are skipped) */
function consumers(ds: Dataset): Map<number, number[]> {
  let m = consumersCache.get(ds);
  if (m) return m;
  m = new Map();
  const has = new Set<string>();
  for (const r of ds.recipes) {
    if (r.id.startsWith('repair_') || r.id.startsWith('enhance_')) continue;
    for (const o of r.outputs) {
      if (ds.base.has(o)) continue;
      for (const [k] of r.inputs) {
        if (k === o || has.has(`${k}|${o}`)) continue;
        has.add(`${k}|${o}`);
        const list = m.get(k);
        if (list) list.push(o);
        else m.set(k, [o]);
      }
    }
  }
  consumersCache.set(ds, m);
  return m;
}

/**
 * Everything built from `ingredient` through any recipe, as a tree (each item hangs under the first,
 * shortest path that reaches it). Keeps only branches that end in equipment from `equipment`.
 */
export function usageTree(ingredient: number, ds: Dataset, equipment: Set<number>): UsageNode {
  const cons = consumers(ds);
  const seen = new Set<number>([ingredient]);
  const build = (item: number, depth: number): UsageNode => ({ item, depth, equipment: equipment.has(item), count: 0, children: [] });
  const root = build(ingredient, 0);
  let level = [root];
  while (level.length) {
    const next: UsageNode[] = [];
    for (const n of level)
      for (const k of cons.get(n.item) ?? []) {
        if (seen.has(k)) continue;
        seen.add(k);
        const c = build(k, n.depth + 1);
        n.children.push(c);
        next.push(c);
      }
    level = next;
  }
  const prune = (n: UsageNode): number => {
    n.children = n.children.filter((c) => prune(c) > 0);
    n.count = n.children.reduce((a, c) => a + c.count, 0) + (n.equipment && n.item !== ingredient ? 1 : 0);
    n.children.sort((a, b) => b.count - a.count || (ds.depth.get(b.item)?.[0] ?? 0) - (ds.depth.get(a.item)?.[0] ?? 0));
    return n.count;
  };
  prune(root);
  return root;
}

/** Same left-to-right layout as the dependency tree, for the usage tree. */
export function layoutUsage(root: UsageNode): { nodes: { node: UsageNode; x: number; y: number }[]; links: { from: { x: number; y: number }; to: { x: number; y: number } }[]; width: number; height: number } {
  const { nodeW, nodeH, colGap, rowGap } = USAGE_BOX;
  const rowH = nodeH + rowGap;
  const nodes: { node: UsageNode; x: number; y: number }[] = [];
  const links: { from: { x: number; y: number }; to: { x: number; y: number } }[] = [];
  let row = 0;
  let maxDepth = 0;
  const place = (n: UsageNode): { node: UsageNode; x: number; y: number } => {
    maxDepth = Math.max(maxDepth, n.depth);
    const kids = n.children.map(place);
    const y = kids.length ? (kids[0].y + kids[kids.length - 1].y) / 2 : row++ * rowH;
    const laid = { node: n, x: n.depth * (nodeW + colGap), y };
    nodes.push(laid);
    kids.forEach((k) => links.push({ from: laid, to: k }));
    return laid;
  };
  place(root);
  return { nodes, links, width: maxDepth * (nodeW + colGap) + nodeW, height: Math.max(1, row) * rowH - rowGap };
}

/**
 * Shows the biggest branches first: starts from the root and keeps opening the branch with the most
 * equipment while the picture stays within `maxLeaves` boxes. Branches in `open` are always opened.
 */
export function trimUsage(root: UsageNode, open: Set<number>, maxLeaves: number | null): UsageNode {
  const E = new Set<number>(open);
  if (root.children.length) E.add(root.item);
  const leaves = (n: UsageNode): number => (E.has(n.item) && n.children.length ? n.children.reduce((a, c) => a + leaves(c), 0) : 1);
  if (maxLeaves === null) {
    const all = (n: UsageNode) => {
      if (n.children.length) E.add(n.item);
      n.children.forEach(all);
    };
    all(root);
  } else {
    for (;;) {
      const total = leaves(root);
      let best: UsageNode | null = null;
      const visit = (n: UsageNode) => {
        if (!E.has(n.item) && n.children.length) {
          if (total - 1 + n.children.length <= maxLeaves && (!best || n.count > best.count)) best = n;
        } else if (E.has(n.item)) n.children.forEach(visit);
      };
      visit(root);
      if (!best) break;
      E.add((best as UsageNode).item);
    }
  }
  const view = (n: UsageNode): UsageNode => {
    const expanded = E.has(n.item) && n.children.length > 0;
    return { ...n, children: expanded ? n.children.map(view) : [], hidden: !expanded && n.children.length ? n.count - (n.equipment && n.item !== root.item ? 1 : 0) : undefined };
  };
  return view(root);
}
