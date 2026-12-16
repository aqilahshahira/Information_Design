/** Tuple shapes exactly as stored in public/data/akkadia.json (compact on purpose: ~3,700 recipes). */
export type RawItem = [ko: string, en: string, icon: string, type: number];
export type RawRecipe = [
  facility: number,
  level: number,
  recipeClass: number,
  inputs: [item: number, qty: number][],
  outputs: number[],
  facilityXp: number,
  totalInputQty: number,
  recipeId: string,
];
export interface RawDataset {
  /** [facility key, English name] */
  f: [string, string][];
  /** item type names, indexed by RawItem[3] */
  ty: string[];
  cls: string[];
  it: RawItem[];
  r: RawRecipe[];
  /** items that appear in no recipe: [ko, en, type] */
  un: [string, string, number][];
  /** craftable item index -> [crafting steps on the easiest route, starting materials, recipe index used] */
  dp: Record<string, [steps: number, startingMaterials: number, recipe: number]>;
  /** items that only have reverse recipes (ingot ↔ block); treated as starting materials */
  bs: number[];
  /** cumulative XP needed per facility level (index 0 = level 1) */
  th: number[][];
}

export interface Item {
  ko: string;
  en: string;
  icon: string;
  type: number;
}
export interface Recipe {
  idx: number;
  id: string;
  facility: number;
  level: number;
  inputs: [item: number, qty: number][];
  outputs: number[];
  xp: number;
  qty: number;
}
export interface Facility {
  key: string;
  name: string;
}
export interface Dataset {
  facilities: Facility[];
  items: Item[];
  /** the recipes the panels analyse: repair and enhance recipes are left out unless the user includes them */
  recipes: Recipe[];
  /** every recipe, in file order (recipe indexes, craft logs and routes point into this list) */
  all: Recipe[];
  unused: { ko: string; en: string; type: number }[];
  /** craftable item -> [steps on the easiest route, distinct starting materials (raw + base)] */
  depth: Map<number, [steps: number, startingMaterials: number]>;
  /** craftable item -> index of the recipe used on its easiest route */
  bestRecipe: Map<number, number>;
  /** items with only reverse recipes; the dependency tree stops at them */
  base: Set<number>;
  thresholds: number[][];
}

export interface FacilityProgress {
  /** recipes per level L1..L5 */
  counts: number[];
  /** cumulative % of the facility's recipes unlocked at each level */
  unlockedPct: number[];
  /** estimated crafts to reach the next level (L1→L2 … L4→L5) */
  craftsToNext: (number | null)[];
}
export interface Indexes {
  /** recipes using the item as an ingredient */
  uses: number[];
  /** recipes at level 5 using the item as an ingredient */
  level5Uses: number[];
  /** distinct other items each item feeds into */
  products: Set<number>[];
  /** the same, counting crafting recipes only (repair and enhance recipes never make an item "used") */
  craftProducts: Set<number>[];
  /** distinct ingredient → product links */
  edges: number;
  progression: FacilityProgress[];
}

export type Measure = 'recipes' | 'products';
export type ConnectionView = 'item' | 'flow';

export interface UiState {
  /** -1 = all facilities */
  facility: number;
  /** 0 = all levels */
  level: number;
  item: number | null;
  networkLimit: number;
  /** recipe index -> times crafted, when a craft log has been loaded */
  craftLog: Record<number, number> | null;
  measure: Measure;
  view: ConnectionView;
  showUnused: boolean;
  /** include repair and enhance recipes in every panel (off by default: they return the same item) */
  maint: boolean;
}
