# AKKADIA — Framework 02: Combat Efficiency & Death Causes (전투 효율 & 사망 원인 분석)

## Purpose
Designer handoff for Screen 2 from the already-submitted team proposal. **All counts originate from the older Beta Gameplay & Item Analytics report, page 4 (combat/deaths) and page 2 (item rarity).** These are **reported aggregates**, NOT validated raw event-level logs. The newer October 22 recipe dataset contains no combat data.

## Data files
- `01_combat_kpis.csv`: attack hits = 4,352; character deaths = 141; derived top-two monster deaths = 99 (70.21% of reported 141 deaths).
- `02_monster_death_bubbles.csv`: cragling_weak 68 (48.23%), rift_stalker_weak 31 (21.99%), small_zombie 19 (13.48%), Other grouped 23 (16.31%). **Other is a group, not a single monster.** Death totals reconcile to 141.
- `03_item_rarity_reported.csv`: Normal 552 (53.28%), Rare 179 (17.28%), Uncommon 119 (11.49%), Unique 112 (10.81%), Legendary 74 (7.14%). Total = 1,036 item definitions.
- `04_chart_source_and_limits.csv`: chart-to-source checklist and warnings.
- `05_scatter_raw_log_schema_REQUEST_ONLY.csv`: **EMPTY COLUMN TEMPLATE**, not data. Only use if future real logs become available. Never fill with invented events.

## Visual design specifications
1. **KPI strip**: 4,352 Attack Hits; 141 Character Deaths; 99 Top-2 Deaths; 70.21% Top-2 Share. Label all as *Historical beta report — aggregated figures*. Do not combine 'hits' and 'deaths' into a calculated rate (different event denominators).
2. **Main chart: interactive packed bubble chart** from `02_monster_death_bubbles.csv`. Bubble size = deaths, color = monster category, hover = name/count/percent, click = focused side panel. Show 'Other (grouped)' rather than implying a distinct monster.
3. **Supporting rarity chart** from `03_item_rarity_reported.csv`: treemap or 100% stacked bar with 'All item definitions, historical 1,036-item snapshot' label. **Normal 53.3% does NOT mean 53.3% of equipped gear**. We have no player gear/equip-by-rarity observations.
4. **Scatter plot request**: cannot accurately make a combat efficiency XY scatter without encounter/player-level data, monster-specific attack counts, or damage. Do NOT simulate points or place death counts against their own percentages and claim a correlation. Instead explain 'scatter pending raw event logs' or substitute bubble ranking for the demo.

## Findings the designer can label
- 68 of the 141 reported deaths are attributed to `cragling_weak` (48.2% rounded).
- `cragling_weak` and `rift_stalker_weak` together account for 99 of 141 (70.2%) reported deaths.
- Normal items account for 552 of the 1,036 **item definitions** in the report (53.3% rounded). This is NOT equipped item rarity.
- A distribution of death causes alone is **not evidence** of monster lethality rate, combat efficiency, or lack of starter armor; those interpretations require encounter counts, equipment details and other controls.

## Data provenance / caution
Source: `AKKADIA_Beta_Gameplay_Item_Analytics_ (3).pdf` page 4 for combat and page 2 for rarities (page numbering as PDF pages). Historic figures are from an earlier version. Do not mix with `items_clean.csv` (951-item snapshot) or latest recipe CSV (3,609 recipes), unless matching definitions and dates have been validated. Percentages computed from integer counts; rounding means displayed figures may total 100.01%.

## Suggested titles
- Screen 2: Combat & Death Causes — Historical Beta Snapshot
- Monster Death Breakdown (Reported)
- Item Rarity Distribution — Reported Catalog, Not Equipped Gear
- Need raw logs for combat efficiency scatter
