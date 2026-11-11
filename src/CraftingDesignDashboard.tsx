import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend)

const stations = [
  'crafting_table',
  'anvil',
  'enhancement_table',
  'synthesis_table',
  'furnace',
  'brewing_stand',
] as const

type Station = (typeof stations)[number]
type Level = 1 | 2 | 3 | 4 | 5
export type CraftingStation = 'all' | Station
export type CraftingLevel = 'all' | Level
type StationReport = {
  designed: number
  craftedRecipes: number
  crafts: number
  levels: Partial<Record<Level, [number, number]>>
}
type PlayerReport = {
  players: number
  dailyCrafts: number[]
}

const report: Record<Station, StationReport> = {
  crafting_table: {
    designed: 610,
    craftedRecipes: 243,
    crafts: 64540,
    levels: { 1: [452, 208], 2: [10, 10], 3: [19, 11], 4: [11, 11], 5: [118, 3] },
  },
  anvil: {
    designed: 338,
    craftedRecipes: 86,
    crafts: 4741,
    levels: { 1: [28, 28], 2: [20, 20], 3: [36, 21], 4: [20, 14], 5: [234, 3] },
  },
  enhancement_table: {
    designed: 338,
    craftedRecipes: 0,
    crafts: 0,
    levels: { 1: [338, 0] },
  },
  synthesis_table: {
    designed: 169,
    craftedRecipes: 43,
    crafts: 855,
    levels: { 1: [14, 14], 2: [10, 10], 3: [18, 10], 4: [10, 9], 5: [117, 0] },
  },
  furnace: {
    designed: 99,
    craftedRecipes: 25,
    crafts: 27669,
    levels: { 1: [91, 21], 2: [4, 2], 3: [2, 1], 5: [2, 1] },
  },
  brewing_stand: {
    designed: 30,
    craftedRecipes: 0,
    crafts: 0,
    levels: { 1: [26, 0], 2: [1, 0], 3: [1, 0], 4: [1, 0], 5: [1, 0] },
  },
}

const playerReport: Record<'all' | Station, PlayerReport> = {
  all: {
    players: 40,
    dailyCrafts: [2895, 5724, 11406, 16165, 9224, 6726, 10168, 9375, 13905, 10077, 2140],
  },
  crafting_table: {
    players: 40,
    dailyCrafts: [2617, 4597, 8779, 11774, 5680, 4062, 7316, 5463, 8540, 4773, 939],
  },
  anvil: {
    players: 24,
    dailyCrafts: [94, 287, 512, 548, 343, 522, 249, 402, 795, 840, 149],
  },
  enhancement_table: {
    players: 0,
    dailyCrafts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  synthesis_table: {
    players: 21,
    dailyCrafts: [25, 16, 54, 199, 98, 78, 84, 51, 161, 89, 0],
  },
  furnace: {
    players: 27,
    dailyCrafts: [159, 824, 2061, 3644, 3103, 2064, 2519, 3459, 4409, 4375, 1052],
  },
  brewing_stand: {
    players: 0,
    dailyCrafts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
}

const stationLabels: Record<Station, string> = {
  crafting_table: 'Crafting table',
  anvil: 'Anvil',
  enhancement_table: 'Enhancement table',
  synthesis_table: 'Synthesis table',
  furnace: 'Furnace',
  brewing_stand: 'Brewing stand',
}
const dateLabels = ['10/12', '10/13', '10/14', '10/15', '10/16', '10/17', '10/18', '10/19', '10/20', '10/21', '10/22']
const palette = ['#3b6ea8', '#e08a3c', '#4c9f70', '#c4566b', '#8a6bbf', '#c9b037']
const numberFormat = new Intl.NumberFormat()
const formatNumber = (value: number) => numberFormat.format(value)
const formatStation = (station: Station) => stationLabels[station]
const chartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'top' } },
}

function getStationData(selectedStation: CraftingStation) {
  const activeStations: readonly Station[] = selectedStation === 'all' ? stations : [selectedStation]
  const players = playerReport[selectedStation]
  const designed = activeStations.reduce((total, station) => total + report[station].designed, 0)
  const craftedRecipes = activeStations.reduce((total, station) => total + report[station].craftedRecipes, 0)
  const crafts = activeStations.reduce((total, station) => total + report[station].crafts, 0)
  const selectedLevels = ([1, 2, 3, 4, 5] as Level[]).map((level) =>
    activeStations.reduce<[number, number]>(
      (totals, station) => {
        const values = report[station].levels[level] || [0, 0]
        totals[0] += values[0]
        totals[1] += values[1]
        return totals
      },
      [0, 0],
    ),
  )

  return { players, designed, craftedRecipes, crafts, selectedLevels }
}

type CraftingOverviewProps = {
  selectedStation: CraftingStation
  onStationChange: (station: CraftingStation) => void
  selectedLevel: CraftingLevel
}

interface CraftingFilterProps extends CraftingOverviewProps {
  onLevelChange: (level: CraftingLevel) => void
}

export function CraftingDesignFilters({
  selectedStation,
  onStationChange,
  selectedLevel,
  onLevelChange,
}: CraftingFilterProps) {
  return (
    <div className="crafting-sidebar-filters">
      <label className="crafting-sidebar-filter-group">
        <span className="crafting-sidebar-filter-label">Station</span>
        <select
          className="crafting-sidebar-station-select"
          value={selectedStation}
          onChange={(event) => onStationChange(event.target.value as CraftingStation)}
        >
          <option value="all">All stations</option>
          {stations.map((station) => (
            <option key={station} value={station}>{formatStation(station)}</option>
          ))}
        </select>
      </label>

      <div className="crafting-sidebar-filter-group">
        <span className="crafting-sidebar-filter-label">Facility level</span>
        <nav className="crafting-sidebar-level-buttons" aria-label="Filter by facility level">
          <button
            type="button"
            className={selectedLevel === 'all' ? 'active' : ''}
            aria-pressed={selectedLevel === 'all'}
            onClick={() => onLevelChange('all')}
          >
            All
          </button>
          {([1, 2, 3, 4, 5] as Level[]).map((level) => (
            <button
              type="button"
              key={level}
              className={selectedLevel === level ? 'active' : ''}
              aria-pressed={selectedLevel === level}
              onClick={() => onLevelChange(level)}
            >
              L{level}
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}

export function CraftingDesignOverview({
  selectedStation,
  onStationChange,
  selectedLevel,
}: CraftingOverviewProps) {
  const { players, designed, craftedRecipes, crafts, selectedLevels } = getStationData(selectedStation)
  const visibleLevels: Level[] = selectedLevel === 'all' ? [1, 2, 3, 4, 5] : [selectedLevel]
  const [levelDesigned, levelCraftedRecipes] = selectedLevel === 'all'
    ? [designed, craftedRecipes]
    : selectedLevels[selectedLevel - 1]
  const isSpecificLevelSelected = selectedLevel !== 'all'
  const chooseStation = (station: CraftingStation) => {
    onStationChange(selectedStation === station ? 'all' : station)
  }

  return (
    <section className="crafting-report crafting-insight-overview" aria-label="Crafting overview">
      <div className="crafting-report-kpis">
        <article><strong>{formatNumber(levelDesigned)}</strong><span>Recipes designed</span></article>
        <article><strong>{formatNumber(levelCraftedRecipes)} ({levelDesigned ? Math.round(levelCraftedRecipes / levelDesigned * 100) : 0}%)</strong><span>Recipes ever crafted</span></article>
        <article>
          <strong>{isSpecificLevelSelected ? 'N/A' : formatNumber(crafts)}</strong>
          <span>Total crafts{isSpecificLevelSelected ? ' (not available by level)' : ''}</span>
        </article>
        <article><strong>{formatNumber(levelDesigned - levelCraftedRecipes)}</strong><span>Never crafted</span></article>
        <article>
          <strong>{isSpecificLevelSelected ? 'N/A' : `${formatNumber(players.players)} (${Math.round(players.players / 165 * 100)}%)`}</strong>
          <span>Players who crafted{isSpecificLevelSelected ? ' (not available by level)' : ''}</span>
        </article>
      </div>

      <div className="crafting-report-grid">
        <article className="crafting-report-card">
          <h3>Designed vs crafted recipes</h3>
          <p>Click a bar to filter stations.</p>
          <div className="crafting-report-chart">
            <Bar
              data={{
                labels: stations.map(formatStation),
                datasets: [
                  {
                    label: 'Designed',
                    data: stations.map((station) => report[station].designed),
                    backgroundColor: stations.map((station) => selectedStation === 'all' || selectedStation === station ? palette[0] : `${palette[0]}66`),
                  },
                  {
                    label: 'Crafted',
                    data: stations.map((station) => report[station].craftedRecipes),
                    backgroundColor: stations.map((station) => selectedStation === 'all' || selectedStation === station ? palette[1] : `${palette[1]}66`),
                  },
                ],
              }}
              options={{
                ...chartOptions,
                onClick: (_event, elements) => {
                  if (elements.length) chooseStation(stations[elements[0].index])
                },
              }}
            />
          </div>
        </article>

        <article className="crafting-report-card">
          <h3>Coverage by facility level</h3>
          <p>{selectedStation === 'all' ? 'All stations combined.' : `${formatStation(selectedStation)} only.`}</p>
          <div className="crafting-report-chart">
            <Bar
              data={{
                labels: visibleLevels.map((level) => `L${level}`),
                datasets: [
                  { label: 'Designed', data: visibleLevels.map((level) => selectedLevels[level - 1][0]), backgroundColor: palette[0] },
                  { label: 'Crafted', data: visibleLevels.map((level) => selectedLevels[level - 1][1]), backgroundColor: palette[1] },
                ],
              }}
              options={chartOptions}
            />
          </div>
        </article>
      </div>

      <div className="crafting-report-grid crafting-daily-grid">
        <article className="crafting-report-card crafting-daily-card">
          <h3>Crafts per day</h3>
          <p>
            {selectedStation === 'all' ? 'All stations' : formatStation(selectedStation)} · 12 to 22 Oct
            (22 Oct is a partial day). Daily totals aren't available by level, so the level filter doesn't affect this chart.
          </p>
          <div className="crafting-report-chart">
            <Line
              data={{
                labels: dateLabels,
                datasets: [{
                  label: 'Crafts',
                  data: players.dailyCrafts,
                  borderColor: palette[1],
                  backgroundColor: palette[1],
                  borderWidth: 2,
                  tension: 0.25,
                  pointRadius: 3,
                  pointHoverRadius: 5,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { grid: { display: false } },
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
                plugins: { legend: { display: false } },
              }}
            />
          </div>
        </article>
      </div>
    </section>
  )
}
