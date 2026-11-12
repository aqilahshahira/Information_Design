import { useMemo } from 'react'
import type { ChartOptions } from 'chart.js'
import { Bar, Scatter } from 'react-chartjs-2'
import referenceDataJson from './data/monster_crafting_reference.json'
import type { CraftingStation } from './CraftingDesignDashboard'

type Item = [name: string, rarity: string, drops: number, stationCrafts: number[]]
type Monster = {
  m: string
  t: 'weak' | 'medium' | 'strong' | 'other'
  k: number
  h: number
  rem: number[]
  dr: [itemIndex: number, count: number][]
}
type ReferenceData = {
  st: string[]
  items: Item[]
  mons: Monster[]
  T: number
}
export type ReferenceChartFilterState = {
  rarity: string
  tier: string
  measure: 'share' | 'count'
  limit: string
  item: string
}

const data = referenceDataJson as ReferenceData
const colors = ['#3b6ea8', '#e08a3c', '#4c9f70', '#c4566b', '#8a6bbf', '#9a9a95']
const removalReasons = [
  'Killed by a player',
  'Despawned: player moved away',
  'Despawned: room released',
  'Other',
]
const removalColors = [colors[3], colors[1], colors[0], colors[5]]
const rarities = ['Common', 'Uncommon', 'Rare']
const tiers = [
  ['weak', 'Weak'],
  ['medium', 'Medium'],
  ['strong', 'Strong'],
  ['other', 'No tier in name'],
] as const
const formatMonster = (name: string) => name.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
const formatNumber = (value: number) => Math.round(value).toLocaleString()

function FilterButtons({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="reference-filter">
      <span>{label}</span>
      <div>
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            className={value === option.value ? 'active' : ''}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function useSelectedItems(rarity: string) {
  return useMemo(
    () => new Set(data.items.flatMap((item, index) => rarity === 'all' || item[1] === rarity ? [index] : [])),
    [rarity],
  )
}

function useSelectedMonsters(tier: string) {
  return useMemo(() => data.mons.filter((monster) => tier === 'all' || monster.t === tier), [tier])
}

export function ReferenceChartFilters({
  filters,
  onChange,
}: {
  filters: ReferenceChartFilterState
  onChange: (filters: ReferenceChartFilterState) => void
}) {
  const update = <Key extends keyof ReferenceChartFilterState>(
    key: Key,
    value: ReferenceChartFilterState[Key],
  ) => onChange({ ...filters, [key]: value })

  return (
    <div className="reference-sidebar-filters">
      <span className="sidebar-label">Chart filters</span>
      <FilterButtons
        label="Item rarity"
        value={filters.rarity}
        onChange={(value) => update('rarity', value)}
        options={[{ value: 'all', label: 'All' }, ...rarities.map((value) => ({ value, label: value }))]}
      />
      <FilterButtons
        label="Monster tier"
        value={filters.tier}
        onChange={(value) => update('tier', value)}
        options={[{ value: 'all', label: 'All' }, ...tiers.map(([value, label]) => ({ value, label }))]}
      />
      <label className="reference-select">
        Show
        <select
          value={filters.measure}
          onChange={(event) => update('measure', event.target.value as ReferenceChartFilterState['measure'])}
        >
          <option value="share">Share of removals %</option>
          <option value="count">Number of removals</option>
        </select>
      </label>
      <label className="reference-select">
        Monsters
        <select value={filters.limit} onChange={(event) => update('limit', event.target.value)}>
          <option value="10">Top 10</option>
          <option value="20">Top 20</option>
          <option value="999">All</option>
        </select>
      </label>
      <label className="reference-select">
        Items counted
        <select value={filters.item} onChange={(event) => update('item', event.target.value)}>
          <option value="-1">All items in the rarity filter</option>
          {data.items.slice(0, 15).map((entry, index) => (
            <option key={entry[0]} value={index}>{entry[0]} ({entry[1]})</option>
          ))}
        </select>
      </label>
    </div>
  )
}

function PanelTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="reference-panel-heading">
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

function MonsterRemovalChart({ filters }: { filters: ReferenceChartFilterState }) {
  const { rarity, tier, measure, limit } = filters
  const selectedItems = useSelectedItems(rarity)
  const selectedMonsters = useSelectedMonsters(tier)
  const matchingMonsters = selectedMonsters
    .filter((monster) => monster.dr.some(([index]) => selectedItems.has(index)))
    .sort((a, b) => b.rem.reduce((sum, value) => sum + value, 0) - a.rem.reduce((sum, value) => sum + value, 0))
  const displayedMonsters = matchingMonsters.slice(0, Number(limit))
  const totalRemovals = matchingMonsters.reduce((sum, monster) => sum + monster.rem.reduce((part, value) => part + value, 0), 0)
  const playerKills = matchingMonsters.reduce((sum, monster) => sum + monster.rem[0], 0)
  const chartData = {
    labels: displayedMonsters.map((monster) => formatMonster(monster.m)),
    datasets: removalReasons.map((reason, index) => ({
      label: reason,
      data: displayedMonsters.map((monster) =>
        measure === 'share'
          ? Number(((100 * monster.rem[index]) / monster.rem.reduce((sum, value) => sum + value, 0)).toFixed(1))
          : monster.rem[index],
      ),
      backgroundColor: removalColors[index],
    })),
  }
  const options: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { stacked: true, beginAtZero: true, max: measure === 'share' ? 100 : undefined },
      y: { stacked: true, ticks: { autoSkip: false } },
    },
    plugins: { legend: { position: 'top' } },
  }

  return (
    <section className="panel reference-chart-card">
      <PanelTitle
        title="Why monsters leave the game"
        description="Share of removals by reason. Only player kills produce drops; the other reasons are despawns."
      />
      <div className="reference-chart reference-removal-chart">
        <Bar data={chartData} options={options} />
      </div>
      <p className="reference-summary">
        {matchingMonsters.length
          ? `${matchingMonsters.length} monsters match; ${((100 * playerKills) / totalRemovals).toFixed(0)}% of ${formatNumber(totalRemovals)} removals were player kills.`
          : 'No monsters match this combination.'}
      </p>
    </section>
  )
}

type ScatterPoint = {
  x: number
  y: number
  monster: string
  kills: number
}

function EffortRewardChart({ filters }: { filters: ReferenceChartFilterState }) {
  const { rarity, tier, item } = filters
  const selectedItems = useSelectedItems(rarity)
  const selectedMonsters = useSelectedMonsters(tier).filter((monster) => monster.k >= 300)
  const itemIndex = Number(item)
  const itemsToCount = itemIndex < 0 ? selectedItems : new Set([itemIndex])
  const datasets = tiers.map(([monsterTier, label], index) => {
    const monsters = selectedMonsters.filter((monster) => monster.t === monsterTier)
    const points: ScatterPoint[] = monsters.map((monster) => ({
      x: monster.h,
      y: monster.dr.reduce((sum, [dropIndex, count]) => sum + (itemsToCount.has(dropIndex) ? count : 0), 0) / monster.k,
      monster: monster.m,
      kills: monster.k,
    }))
    return {
      label,
      data: points,
      backgroundColor: colors[[2, 1, 3, 0][index]],
      pointRadius: points.map((point) => 4 + Math.sqrt(point.kills / 8300) * 14),
    }
  })
  const options: ChartOptions<'scatter'> = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { beginAtZero: true, title: { display: true, text: 'Median hits to kill' } },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: itemIndex < 0 ? 'Selected items dropped per kill' : `${data.items[itemIndex][0]} dropped per kill`,
        },
      },
    },
    plugins: {
      tooltip: {
        callbacks: {
          title: (items) => items[0] ? formatMonster((items[0].raw as ScatterPoint).monster) : '',
          label: (context) => {
            const point = context.raw as ScatterPoint
            return [`${formatNumber(point.kills)} kills`, `Median hits to kill: ${point.x}`, `${point.y.toFixed(2)} items per kill`]
          },
        },
      },
    },
  }

  return (
    <section className="panel reference-chart-card">
      <PanelTitle
        title="Effort vs reward by monster"
        description="Each dot is a monster type with at least 300 kills. Horizontal: median hits to kill. Vertical: items dropped per kill. Dot size: number of kills."
      />
      <div className="reference-chart reference-scatter-chart">
        <Scatter data={{ datasets }} options={options} />
      </div>
      <p className="reference-summary">
        {datasets.reduce((count, dataset) => count + dataset.data.length, 0)} monsters shown.
      </p>
    </section>
  )
}

function RarityDemandChart({
  selectedStation,
  filters,
}: {
  selectedStation: CraftingStation
  filters: ReferenceChartFilterState
}) {
  const { rarity, tier } = filters
  const selectedItems = useSelectedItems(rarity)
  const selectedMonsters = useSelectedMonsters(tier)
  const stationIndex = selectedStation === 'all' ? -1 : data.st.indexOf(selectedStation)
  const demandFor = (item: Item) => stationIndex < 0 ? item[3].reduce((sum, value) => sum + value, 0) : item[3][stationIndex]
  const supply = Array.from(selectedItems)
    .map((index) => ({
      index,
      drops: selectedMonsters.reduce(
        (sum, monster) => sum + (monster.dr.find(([dropIndex]) => dropIndex === index)?.[1] || 0),
        0,
      ),
    }))
    .filter(({ index, drops }) => drops > 0 || demandFor(data.items[index]) > 0)
    .sort((a, b) => b.drops - a.drops)
  const topItems = supply.slice(0, 15)
  const totalDrops = supply.reduce((sum, entry) => sum + entry.drops, 0)
  const totalDemand = supply.reduce((sum, entry) => sum + demandFor(data.items[entry.index]), 0)
  const chartData = {
    labels: topItems.map(({ index }) => data.items[index][0]),
    datasets: [
      {
        label: 'Share of drops %',
        data: topItems.map(({ drops }) => totalDrops ? Number((100 * drops / totalDrops).toFixed(2)) : 0),
        backgroundColor: colors[2],
      },
      {
        label: 'Share of crafting demand %',
        data: topItems.map(({ index }) => totalDemand ? Number((100 * demandFor(data.items[index]) / totalDemand).toFixed(2)) : 0),
        backgroundColor: colors[3],
      },
    ],
  }
  const options: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    scales: { x: { beginAtZero: true }, y: { ticks: { autoSkip: false } } },
    plugins: {
      tooltip: {
        callbacks: {
          afterBody: (items) => {
            const name = items[0]?.label
            const matchedItem = data.items.find((entry) => entry[0] === name)
            return matchedItem ? [`${matchedItem[1]} item`] : []
          },
        },
      },
      legend: { position: 'top' },
    },
  }
  const zeroDemandDrops = supply.filter(({ index, drops }) => demandFor(data.items[index]) === 0 && drops > 0).length

  return (
    <section className="panel reference-chart-card">
      <PanelTitle
        title="Item rarity vs crafting demand"
        description="Compares how often each item drops with how much crafting uses it. Rarity is derived from drop share."
      />
      <div className="reference-chart reference-demand-chart">
        <Bar data={chartData} options={options} />
      </div>
      <p className="reference-summary">
        {supply.length
          ? `Shares are within the ${supply.length} selected items at ${selectedStation === 'all' ? 'all stations' : formatMonster(selectedStation)} (top ${topItems.length} shown). Items dropped but never used there: ${zeroDemandDrops}.`
          : 'No items match this combination.'}
      </p>
    </section>
  )
}

export default function ReferenceCharts({
  filters,
  selectedStation,
}: {
  filters: ReferenceChartFilterState
  selectedStation: CraftingStation
}) {
  return (
    <>
      <div className="dashboard-grid reference-primary-grid reference-charts-grid">
        <MonsterRemovalChart filters={filters} />
        <RarityDemandChart selectedStation={selectedStation} filters={filters} />
      </div>
      <div className="dashboard-grid reference-secondary-grid reference-charts-grid">
        <EffortRewardChart filters={filters} />
      </div>
    </>
  )
}
