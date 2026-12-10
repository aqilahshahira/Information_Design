# AKKADIA Crafting Growth Explorer

An explorer for game system and progression designers. Where recipe planners answer "what does one item need?",
this answers "where does the whole recipe set stall?". Every graph follows the same facility, level and item filters.

| Panel | Question | Component |
|---|---|---|
| Key findings | What should I look at first? (three sentences, with advice, that follow the filters) | `FindingsStrip`, `lib/findings.ts` |
| Heatmap | Where does designed content go unused? | `DesignedUsedPanel` |
| Ingredient bars | Which ingredients matter most? | `IngredientPanel` |
| Crafting depth | How deep is the content? | `InsightPanels` |
| Network | What links to the selected item? | `ConnectionsPanel` (zoom with buttons or wheel, drag to pan) |
| Unlock by level | When does content unlock? | `InsightPanels` |
| Dependency tree | Why is it complex? / Which equipment uses it? | `EquipmentPanel` |
| Insights page | Which conditions should we review first? | `DecisionRail` |


Filters (facility, level, item) are kept in the URL hash, for example `#f=2&l=3&i=123`, so a view can be shared.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # data logic, findings, URL state and the main interactions
```

Needs Node 18+.

## Data

The app loads `public/data/akkadia.json` at runtime (3,701 recipes, 1,536 recipe items, 7 facilities, about 4 MB
including 32 px icons). To rebuild it from the CSV export:

```bash
pip install pandas pillow
npm run data -- "path/to/Akkadia Recipes"
```

The script reproduces the shipped file exactly. The JSON uses compact tuples; their shape is documented in
`src/types.ts`.

### Limits to keep in mind

- The catalog is a list of **designed** recipes. It has no record of what players crafted, so Q1 shows a structural
  stand-in: a recipe counts as "used" when its output feeds another recipe. The panel says so on screen.
- To switch Q1 to real usage, load a craft log with the **Load craft log CSV** button. Columns: `recipe_id,count`
  (or one row per craft, with only `recipe_id`).
- Crafting routes take the easiest recipe per item (fewest steps, then fewest starting materials). Steps = longest
  chain on that route. Starting materials = raw items (no recipe) plus base items (only reverse recipes, such as
  ingot ↔ block). The data does not say how they are obtained. Repair/enhance recipes are ignored.
- Data note: `dp` is `{item: [steps, startingMaterials, recipeIndex]}` and `bs` lists base items. An earlier build had
  wrong step counts; they were recomputed with a loop-safe algorithm (SCC for reverse-recipe loops).
- Repair and enhance recipes are included in recipe counts, which raises the count of some ingredients.
- Facility names in English are set in `scripts/build_data.py`; the CSV only has keys.

## Structure

```
src/
  App.tsx                  state, layout, panel wiring
  types.ts                 raw JSON shape, domain types, UI state
  constants.ts             palette, type names, usage spectrum buckets
  lib/
    dataset.ts             load + parse JSON, build indexes (uses, products, progression)
    select.ts              filtering, counts, "used" definition, craft-log parsing
    network.ts             one item's inflow / outflow
    findings.ts            the Key findings sentences
    urlState.ts            filters <-> URL hash
    equipment.ts           equipment grouping, routes, scope
    path.ts                dependency tree builder and layout (loop-safe)
    decisions.ts           the four review cards
  components/              one file per panel; charts/ holds the SVG charts
  styles.css               design tokens (light and dark) and component styles
  test/                    vitest + Testing Library
scripts/build_data.py      CSV → JSON
```

## Design rules the code follows

- Every panel has one job and its title is the question it answers.
- If two views show the same information, only one exists. The `why` line on each panel says why.
- Colors keep one meaning: green = selected or used, gray = baseline, orange = unused or dead end, blue = counts.
- Wording says "candidate" and "review", never "problem" or "fix": the data shows design structure and does not
  prove that players struggle.
