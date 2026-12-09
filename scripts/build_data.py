#!/usr/bin/env python3
"""Rebuild public/data/akkadia.json from the Akkadia Recipes CSV export.

Usage:  python3 scripts/build_data.py "path/to/Akkadia Recipes" [output.json]
Needs:  pandas, pillow

The JSON is compact on purpose (tuples, not objects): see src/types.ts for the shape.
"""
import base64
import io
import json
import sys
from collections import defaultdict
from pathlib import Path

import pandas as pd
from PIL import Image

# Processing facilities in display order, with English names (the CSV only has keys).
FACILITIES = [
    ("furnace", "Furnace"),
    ("crafting_table", "Equipment Workbench"),
    ("enhancement_table", "Enhancement Table"),
    ("anvil", "Anvil"),
    ("synthesis_table", "Synthesis Table"),
    ("brewing_stand", "Brewing Stand"),
    ("utility_workbench", "Utility Workbench"),
]
ICON_SIZE = 32


def read(root: Path, name: str) -> pd.DataFrame:
    return pd.read_csv(root / "Tables" / f"{name}.csv", encoding="utf-8-sig")


def icon_data_uri(root: Path, path) -> str:
    if not isinstance(path, str):
        return ""
    im = Image.open(root / path).convert("RGBA")
    im.thumbnail((ICON_SIZE, ICON_SIZE))
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def crafting_routes(recipes, n_items):
    """Easiest crafting route for every craftable item.

    Returns (dp, base):
      dp   {item: [steps, starting_materials, recipe_index]} where steps is the longest chain of crafts on the
           easiest route and starting_materials counts the distinct items that route begins from.
      base items that have recipes but only reverse ones (ingot <-> block, stone <-> bundle). They are
           treated as starting materials, because nothing can be crafted into them from scratch.

    Recipes that return an item they consume (repair / enhance) are ignored. Every chosen recipe uses inputs
    with a strictly smaller step count, so a route can never loop.
    """
    made = defaultdict(list)  # item -> [(recipe index, set of input items)]
    for ri, r in enumerate(recipes):
        inputs = {k for k, _ in r[3]}
        for o in r[4]:
            if o not in inputs and inputs:
                made[o].append((ri, inputs))

    resolved = set(range(n_items)) - set(made)  # items with no recipe are raw
    base: set[int] = set()

    def close() -> None:
        changed = True
        while changed:
            changed = False
            for x, recs in made.items():
                if x not in resolved and any(all(y in resolved for y in ins) for _, ins in recs):
                    resolved.add(x)
                    changed = True

    close()
    while True:
        stuck = [x for x in made if x not in resolved]
        if not stuck:
            break
        stuck_set = set(stuck)
        adj = {x: {y for _, ins in made[x] for y in ins if y in stuck_set} for x in stuck}
        index: dict[int, int] = {}
        low: dict[int, int] = {}
        stack: list[int] = []
        on_stack: set[int] = set()
        comps: list[list[int]] = []
        counter = [0]

        def visit(v: int) -> None:  # Tarjan's strongly connected components
            index[v] = low[v] = counter[0]
            counter[0] += 1
            stack.append(v)
            on_stack.add(v)
            for w in adj[v]:
                if w not in index:
                    visit(w)
                    low[v] = min(low[v], low[w])
                elif w in on_stack:
                    low[v] = min(low[v], index[w])
            if low[v] == index[v]:
                comp = []
                while True:
                    w = stack.pop()
                    on_stack.discard(w)
                    comp.append(w)
                    if w == v:
                        break
                comps.append(comp)

        for v in stuck:
            if v not in index:
                visit(v)
        # A closed loop with no way in from raw materials is a base item set.
        closed = [set(c) for c in comps if all(adj[x] <= set(c) for x in c)]
        assert closed, "stuck items must contain at least one closed loop"
        for c in closed:
            base |= c
            resolved |= c
        close()

    leaf = (set(range(n_items)) - set(made)) | base
    INF = 10**9
    steps = {x: (0 if x in leaf else INF) for x in range(n_items)}
    changed = True
    while changed:
        changed = False
        for x, recs in made.items():
            if x in leaf:
                continue
            for _, ins in recs:
                d = 1 + max(steps[y] for y in ins)
                if d < steps[x]:
                    steps[x] = d
                    changed = True

    starts: dict[int, frozenset] = {}
    dp: dict[str, list[int]] = {}
    for x in sorted((x for x in made if x not in leaf), key=lambda x: steps[x]):
        cands = []
        for ri, ins in made[x]:
            if 1 + max(steps[y] for y in ins) == steps[x]:
                s = frozenset().union(*[starts.get(y, frozenset([y])) for y in ins])
                cands.append((len(s), ri, s))
        cands.sort(key=lambda c: (c[0], c[1]))
        starts[x] = cands[0][2]
        dp[str(x)] = [steps[x], len(cands[0][2]), cands[0][1]]
    return dp, sorted(base)


def main(root: Path, out: Path) -> None:
    recipes, inputs, outputs, items = (read(root, n) for n in ("recipes", "recipe_inputs", "recipe_outputs", "items"))
    levels = read(root, "facility_levels")

    inputs = inputs[~inputs.is_empty].copy()
    inputs["item_id"] = inputs.item_id.astype(int)
    used = set(inputs.item_id) | set(outputs.item_id)
    ids = sorted(used)
    index = {item_id: n for n, item_id in enumerate(ids)}
    by_id = items.set_index("item_id")
    types = sorted(items.item_type.dropna().unique())
    facility_index = {key: n for n, (key, _) in enumerate(FACILITIES)}
    classes = sorted(recipes.recipe_class.unique())

    item_rows = [
        [
            str(by_id.loc[i, "name_ko"]),
            str(by_id.loc[i, "name_en"]),
            icon_data_uri(root, by_id.loc[i, "icon_path"]),
            types.index(by_id.loc[i, "item_type"]),
        ]
        for i in ids
    ]
    in_groups = inputs.groupby("recipe_id")
    out_groups = outputs.groupby("recipe_id")
    qty_by_recipe = inputs.groupby("recipe_id").quantity.sum()

    recipe_rows = []
    for r in recipes.itertuples():
        merged: dict[int, int] = {}
        if r.recipe_id in in_groups.groups:
            for x in in_groups.get_group(r.recipe_id).itertuples():
                merged[index[x.item_id]] = merged.get(index[x.item_id], 0) + int(x.quantity)
        outs = (
            [index[x.item_id] for x in out_groups.get_group(r.recipe_id).itertuples()]
            if r.recipe_id in out_groups.groups
            else []
        )
        recipe_rows.append(
            [
                facility_index[r.facility_type],
                int(r.required_facility_level),
                classes.index(r.recipe_class),
                [[k, v] for k, v in merged.items()],
                outs,
                int(r.facility_experience),
                int(qty_by_recipe.get(r.recipe_id, 0)),
                r.recipe_id,
            ]
        )

    thresholds = [
        [int(v) for v in levels[levels.facilityType == key].sort_values("level").requiredCumulativeExperience]
        for key, _ in FACILITIES
    ]
    unused = [
        [str(x.name_ko), str(x.name_en), types.index(x.item_type)]
        for x in items.itertuples()
        if x.item_id not in used
    ]

    dp, base = crafting_routes(recipe_rows, len(item_rows))

    data = {
        "f": [[k, n] for k, n in FACILITIES],
        "ty": types,
        "cls": classes,
        "it": item_rows,
        "r": recipe_rows,
        "un": unused,
        "dp": dp,
        "bs": base,
        "th": thresholds,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{out}: {len(recipe_rows)} recipes, {len(item_rows)} items, {len(unused)} items in no recipe, "
          f"{out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    default_out = Path(__file__).resolve().parent.parent / "public" / "data" / "akkadia.json"
    main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else default_out)
