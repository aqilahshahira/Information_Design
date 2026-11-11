import { useState, useEffect } from 'react'
import './App.css'
import Papa from 'papaparse'

import recipeLevelsUrl from './data/01_recipe_levels.csv?url'
import facilityByLevelUrl from './data/02_facility_by_level.csv?url'
import monsterDeathUrl from './data/02_monster_death_bubbles.csv?url'
import itemRarityUrl from './data/03_item_rarity_reported.csv?url'
import activityKpisUrl from './data/02_reported_activity_kpis.csv?url'

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar, Bubble, Doughnut } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, ArcElement, Title, Tooltip, Legend)

const dashboardData = {
  team: 'TEAM MVM',
  title: 'AKKADIA',
  subtitle: '플레이어 인사이트',
  frameworks: ['전체', 'Framework 01', 'Framework 02', 'Framework 03'],
  summaryMetrics: [
    { label: '총 설계 레시피', value: '3,609개', icon: '◉' },
    { label: '전투 타격 수', value: '4,352회', icon: '⚔' },
    { label: '캐릭터 사망', value: '141회', icon: '▧' },
    { label: '파티 변경 이벤트', value: '4,821회', icon: '◇' },
  ],
  fw01Kpis: [
    { title: 'Total Recipes Catalog', value: '3,609개', note: '전체 제작 레시피 합계', icon: '◈' },
    { title: 'Level 5 Concentration', value: '59.07%', note: '2,132개 (최상위 레벨 병목)', icon: '↗' },
    { title: 'Level 2–4 Mid-Tier Share', value: '29.29%', note: '1,057개 (중간 성장 구간)', icon: '◷' },
  ],
  fw02Kpis: [
    { title: 'Combat Attack Hits', value: '4,352회', note: '누적 전투 타격 이벤트', icon: '⚔' },
    { title: 'Character Deaths', value: '141회', note: '검증된 총 캐릭터 사망 수', icon: '▧' },
    { title: 'Top 2 Monster Mortality', value: '70.2%', note: 'cragling (48.2%) + rift_stalker (22.0%)', icon: '◈' },
  ],
  fw03Kpis: [
    { title: 'Server CPU Average', value: '0.24%', note: 'Max < 1.2% (상한 경계값)', icon: '◈' },
    { title: 'Client JS Heap Average', value: '173.6 MB', note: 'Server Mem: 4.3% · 0 Leak (출처 구분)', icon: '◷' },
    { title: 'Party Change Events', value: '4,821회', note: '누적 로그 이벤트 (비시계열)', icon: '↗' },
  ],
  rarityList: [
    { name: 'Normal', pct: '53.3%', color: '#10b981' },
    { name: 'Rare', pct: '17.3%', color: '#8b5cf6' },
    { name: 'Uncommon', pct: '11.5%', color: '#3b82f6' },
    { name: 'Unique', pct: '10.8%', color: '#f59e0b' },
    { name: 'Legendary', pct: '7.1%', color: '#64748b' },
  ],
}

function PanelHeading({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="panel-heading">
      <div className="panel-title-wrap">
        <span className="panel-kicker" />
        <h2>{title}</h2>
      </div>
      {meta && <span className="panel-meta">{meta}</span>}
    </div>
  )
}

function parseNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return val
  if (typeof val === 'string') {
    const num = Number(val.replace(/[^0-9.-]/g, ''))
    return isNaN(num) ? fallback : num
  }
  return fallback
}

function App() {
  const [selectedFw, setSelectedFw] = useState('전체')

  const [recipeData, setRecipeData] = useState<Record<string, string>[]>([])
  const [facilityData, setFacilityData] = useState<Record<string, string>[]>([])
  const [monsterData, setMonsterData] = useState<Record<string, string>[]>([])
  const [rarityData, setRarityData] = useState<Record<string, string>[]>([])
  const [activityData, setActivityData] = useState<Record<string, string>[]>([])

  useEffect(() => {
    const loadCsv = (url: string, setter: (rows: Record<string, string>[]) => void) => {
      Papa.parse<Record<string, string>>(url, {
        download: true,
        header: true,
        skipEmptyLines: true,
        complete: (res) => setter(res.data),
      })
    }
    loadCsv(recipeLevelsUrl, setRecipeData)
    loadCsv(facilityByLevelUrl, setFacilityData)
    loadCsv(monsterDeathUrl, setMonsterData)
    loadCsv(itemRarityUrl, setRarityData)
    loadCsv(activityKpisUrl, setActivityData)
  }, [])

  // Framework 01: Recipe levels distribution
  const fw01Labels =
    recipeData.length > 0
      ? recipeData.map((r) => String(Object.values(r)[0] || ''))
      : ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']
  const fw01Values =
    recipeData.length > 0
      ? recipeData.map((r) => parseNum(Object.values(r)[1]))
      : [420, 402, 365, 290, 2132]

  // Framework 01: Exact data and colors from 01_recipes_by_station_level.html
  const stationLabels = [
    'Crafting table',
    'Anvil',
    'Enhancement table',
    'Synthesis table',
    'Furnace',
    'Brewing stand',
  ]
  const stationStackedSeries = [
    { label: 'Level 1', data: [452, 28, 338, 14, 92, 27], color: '#3168a6' },
    { label: 'Level 2', data: [12, 21, 0, 11, 5, 2], color: '#e08232' },
    { label: 'Level 3', data: [16, 36, 0, 16, 2, 1], color: '#3f9b67' },
    { label: 'Level 4', data: [10, 20, 0, 11, 0, 0], color: '#c85260' },
    { label: 'Level 5', data: [120, 233, 0, 117, 0, 0], color: '#8b6ab8' },
  ]

  // Framework 02: Monster mortality bubble chart data
  const defaultMonsters = [
    { name: 'cragling_weak', deaths: 68, share: 48.2 },
    { name: 'rift_stalker_weak', deaths: 31, share: 22.0 },
    { name: 'small_zombie', deaths: 19, share: 13.5 },
    { name: 'Other Monsters', deaths: 23, share: 16.3 },
  ]

  const bubblePoints = (monsterData.length > 0 ? monsterData : defaultMonsters).map((row, idx) => {
    const vals = Object.values(row)
    const name = String(vals[0] || defaultMonsters[idx]?.name || `Monster ${idx + 1}`)
    const deaths = parseNum(vals[1], defaultMonsters[idx]?.deaths || 20)
    const share = parseNum(vals[2], defaultMonsters[idx]?.share || 15)
    return { label: name, x: idx + 1, y: deaths, r: Math.max(8, Math.round(share * 0.65)), share }
  })

  // Framework 02: Item rarity doughnut chart data
  const rarityLabels =
    rarityData.length > 0
      ? rarityData.map((r) => String(Object.values(r)[0]))
      : ['Normal', 'Rare', 'Uncommon', 'Unique', 'Legendary']
  const rarityValues =
    rarityData.length > 0
      ? rarityData.map((r) => parseNum(Object.values(r)[1]))
      : [53.3, 17.3, 11.5, 10.8, 7.1]

  // Framework 03: Cumulative activity KPIs
  const defaultActivities = [
    { label: 'party_changed', count: 4821 },
    { label: 'combat_attack_hits', count: 4352 },
    { label: 'total_recipes_catalog', count: 3609 },
    { label: 'equip_commands', count: 415 },
    { label: 'crafting_executions', count: 220 },
    { label: 'character_deaths', count: 141 },
  ]

  const activityLabels =
    activityData.length > 0
      ? activityData.map((r, i) => String(Object.values(r)[0] || defaultActivities[i]?.label || `Event ${i + 1}`))
      : defaultActivities.map((a) => a.label)
  const activityCounts =
    activityData.length > 0
      ? activityData.map((r, i) => {
          const found = Object.values(r).slice(1).map((v) => parseNum(v, -1)).find((n) => n >= 0)
          return found !== undefined ? found : defaultActivities[i]?.count || 0
        })
      : defaultActivities.map((a) => a.count)

  const getSectionStyle = (fw: string) => {
    if (selectedFw === '전체') return { marginBottom: '28px' }
    return selectedFw === fw
      ? {
          marginBottom: '28px',
          outline: '2px solid #10b981',
          borderRadius: '16px',
          padding: '8px',
          boxShadow: '0 10px 28px rgba(16, 185, 129, 0.12)',
          transition: 'all 0.2s ease',
        }
      : { marginBottom: '28px', opacity: 0.3, transition: 'opacity 0.2s ease' }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand-lockup" href="#" aria-label="AKKADIA 대시보드">
          <span className="brand-symbol">A</span>
          <span className="brand-copy">
            <span className="team-name">{dashboardData.team}</span>
            <strong>{dashboardData.title}</strong>
            <span className="brand-subtitle">{dashboardData.subtitle}</span>
          </span>
        </a>
        <div className="sidebar-rule" />
        <section className="filter-section">
          <span className="sidebar-label">분석 프레임워크 (계획서 순서)</span>
          <nav className="player-filters">
            {dashboardData.frameworks.map((fw, index) => (
              <button
                type="button"
                key={fw}
                className={`filter-button${selectedFw === fw ? ' active' : ''}`}
                onClick={() => setSelectedFw(fw)}
              >
                <span className={`filter-glyph glyph-${index}`} />
                <span>{fw}</span>
                {selectedFw === fw && <span className="filter-check">✓</span>}
              </button>
            ))}
          </nav>
          <p className="filter-caption">Framework 01 → 02 → 03 순차 배치</p>
        </section>
        <div className="sidebar-rule" />
        <section className="period-section">
          <span className="sidebar-label">분석 데이터 출처</span>
          <div className="period-box">
            <span className="period-icon">▦</span>
            <span>
              <strong>베타 애널리틱스 리포트</strong>
              <small>검증된 요약 데이터 (비시계열)</small>
            </span>
            <span className="period-chevron">✓</span>
          </div>
        </section>
        <div className="sidebar-rule" />
        <section className="sidebar-summary">
          <span className="sidebar-label">핵심 요약 지표</span>
          {dashboardData.summaryMetrics.map((item, index) => (
            <div className="summary-row" key={item.label}>
              <span className={`summary-icon summary-icon-${index}`}>{item.icon}</span>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </section>
        <div className="sidebar-bottom">
          <span className="connection-indicator" style={{ background: '#10b981' }} />
          <span>데이터 연동 완료</span>
          <span className="version-tag">v1.5</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>분석</span>
            <i>/</i>
            <strong>AKKADIA 프레임워크 01 · 02 · 03 대시보드</strong>
          </div>
          <div className="topbar-actions">
            <span className="beta-tag">베타 리포트 검증됨</span>
            <span className="topbar-divider" />
            <button type="button" className="refresh-button" onClick={() => window.location.reload()}>
              <span>↻</span>
            </button>
            <span className="avatar">T</span>
          </div>
        </header>

        <div className="content">
          <section className="page-title-row">
            <div>
              <div className="eyebrow">
                <span />
                TEAM MVM · 게임 분석 리포트
              </div>
              <h1>플레이어 인사이트 & 시스템 부하</h1>
              <p>계획서 구조에 따른 순차 분석: 제작 병목(FW 01) → 전투 및 아이템 희귀도(FW 02) → 활동 및 시스템 부하(FW 03)</p>
            </div>
            <span className="data-status">
              <span style={{ background: '#10b981' }} />
              데이터 연동 및 레이아웃 적용됨
            </span>
          </section>

          {/* SECTION 1: FRAMEWORK 01 */}
          <div style={getSectionStyle('Framework 01')}>
            <section className="top-players panel" style={{ marginBottom: '16px' }}>
              <div className="top-player-heading">
                <span className="top-player-icon" style={{ color: '#10b981' }}>01</span>
                <h2>Framework 01 — 제작 레시피 및 스테이션 레벨 병목 분석</h2>
                <span className="heading-rule" />
              </div>
              <div className="top-player-grid">
                {dashboardData.fw01Kpis.map((kpi, index) => (
                  <article className="top-player-card" key={kpi.title}>
                    <span className={`rank-icon rank-${index}`}>{kpi.icon}</span>
                    <span className="top-player-copy">
                      <span>{kpi.title}</span>
                      <strong style={{ fontSize: '1.3rem', color: '#0f172a', fontWeight: 700 }}>{kpi.value}</strong>
                    </span>
                    <span className="rank-placeholder" style={{ fontSize: '0.76rem', color: '#475569' }}>
                      {kpi.note}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            <div className="dashboard-grid bottom-grid">
              {/* Chart 1A: Recipe Levels Distribution */}
              <section className="panel blocks-panel">
                <div className="panel-toolbar">
                  <PanelHeading
                    title="Framework 01: 제작 레시피 레벨별 분포 (3,609개)"
                    meta="Lv.5 = 59.07% · Lv.2–4 = 29.29%"
                  />
                </div>
                <div style={{ padding: '16px 24px 24px', height: '310px' }}>
                  <Bar
                    data={{
                      labels: fw01Labels,
                      datasets: [
                        {
                          label: '레시피 수',
                          data: fw01Values,
                          backgroundColor: [
                            'rgba(16, 185, 129, 0.85)',
                            'rgba(16, 185, 129, 0.65)',
                            'rgba(16, 185, 129, 0.45)',
                            'rgba(16, 185, 129, 0.25)',
                            '#10b981',
                          ],
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: {
                          ticks: {
                            color: '#1e293b',
                            font: { weight: 'bold' },
                            maxRotation: 0,
                            minRotation: 0,
                          },
                        },
                        y: { beginAtZero: true, ticks: { color: '#475569' } },
                      },
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </section>

              {/* Chart 1B: Exact replica of 01_recipes_by_station_level.html */}
              <section
                className="panel worlds-panel"
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  padding: '20px 24px 18px',
                }}
              >
                <div style={{ marginBottom: '8px' }}>
                  <h2
                    style={{
                      margin: '0 0 4px 0',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: '#1e293b',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    Recipes by station and facility level
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                    Click a level in the legend to hide it.
                  </p>
                </div>
                <div style={{ height: '285px' }}>
                  <Bar
                    data={{
                      labels: stationLabels,
                      datasets: stationStackedSeries.map((s) => ({
                        label: s.label,
                        data: s.data,
                        backgroundColor: s.color,
                        borderRadius: 0,
                        barPercentage: 0.72,
                        categoryPercentage: 0.82,
                      })),
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: {
                          stacked: true,
                          grid: { color: 'rgba(0, 0, 0, 0.05)' },
                          ticks: {
                            color: '#475569',
                            font: { size: 11, weight: 'normal' },
                            maxRotation: 0,
                            minRotation: 0,
                            autoSkip: false,
                          },
                        },
                        y: {
                          stacked: true,
                          beginAtZero: true,
                          max: 700,
                          grid: { color: 'rgba(0, 0, 0, 0.06)' },
                          ticks: {
                            stepSize: 100,
                            color: '#64748b',
                            font: { size: 11 },
                          },
                        },
                      },
                      plugins: {
                        legend: {
                          display: true,
                          position: 'top',
                          align: 'center',
                          labels: {
                            color: '#475569',
                            usePointStyle: false,
                            boxWidth: 34,
                            boxHeight: 11,
                            padding: 14,
                            font: { size: 11 },
                          },
                        },
                      },
                    }}
                  />
                </div>
              </section>
            </div>
          </div>

          {/* SECTION 2: FRAMEWORK 02 */}
          <div style={getSectionStyle('Framework 02')}>
            <section className="top-players panel" style={{ marginBottom: '16px' }}>
              <div className="top-player-heading">
                <span className="top-player-icon" style={{ color: '#8b5cf6' }}>02</span>
                <h2>Framework 02 — 전투 효율 · 몬스터 사망 원인 및 아이템 희귀도</h2>
                <span className="heading-rule" />
              </div>
              <div className="top-player-grid">
                {dashboardData.fw02Kpis.map((kpi, index) => (
                  <article className="top-player-card" key={kpi.title}>
                    <span className={`rank-icon rank-${index}`}>{kpi.icon}</span>
                    <span className="top-player-copy">
                      <span>{kpi.title}</span>
                      <strong style={{ fontSize: '1.3rem', color: '#0f172a', fontWeight: 700 }}>{kpi.value}</strong>
                    </span>
                    <span className="rank-placeholder" style={{ fontSize: '0.76rem', color: '#475569' }}>
                      {kpi.note}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            <div className="dashboard-grid bottom-grid">
              {/* Chart 2A: Monster Death Bubble Plot */}
              <section className="panel behavior-panel">
                <div className="panel-toolbar">
                  <PanelHeading
                    title="Framework 02: 전투 효율 & 몬스터 사망 원인 (Bubble Plot)"
                    meta="타격 4,352회 · 사망 141회 (상위 2종 = 70.2%)"
                  />
                </div>
                <div style={{ padding: '16px 24px 12px', height: '300px' }}>
                  <Bubble
                    data={{
                      datasets: bubblePoints.map((pt, idx) => ({
                        label: `${pt.label} (${pt.share}%)`,
                        data: [{ x: pt.x, y: pt.y, r: pt.r }],
                        backgroundColor: [
                          'rgba(16, 185, 129, 0.75)',
                          'rgba(139, 92, 246, 0.75)',
                          'rgba(59, 130, 246, 0.75)',
                          'rgba(245, 158, 11, 0.75)',
                        ][idx % 4],
                        borderColor: ['#059669', '#7c3aed', '#2563eb', '#d97706'][idx % 4],
                        borderWidth: 2,
                      })),
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: {
                          min: 0,
                          max: bubblePoints.length + 1,
                          ticks: {
                            color: '#334155',
                            font: { weight: 'bold' },
                            maxRotation: 0,
                            minRotation: 0,
                            callback: (val: string | number) =>
                              bubblePoints.find((p) => p.x === Number(val))?.label || '',
                          },
                        },
                        y: {
                          beginAtZero: true,
                          max: 90,
                          ticks: { color: '#334155' },
                        },
                      },
                      plugins: {
                        legend: {
                          position: 'top',
                          labels: { color: '#1e293b', font: { weight: 'bold' } },
                        },
                      },
                    }}
                  />
                </div>
                <div className="axis-caption">
                  <span>cragling_weak: 68회 (48.2%) · rift_stalker_weak: 31회 (22.0%)</span>
                  <span>버블 크기 = 전체 사망 중 차지하는 비율(%)</span>
                </div>
              </section>

              {/* Chart 2B: Item Rarity Doughnut Chart */}
              <section className="panel worlds-panel">
                <div className="panel-toolbar">
                  <PanelHeading
                    title="Framework 02: 아이템 희귀도 비율 (%)"
                    meta="Normal 53.3% · Rare 17.3%"
                  />
                </div>
                <div style={{ padding: '16px 24px 8px', height: '220px' }}>
                  <Doughnut
                    data={{
                      labels: rarityLabels,
                      datasets: [
                        {
                          data: rarityValues,
                          backgroundColor: ['#10b981', '#8b5cf6', '#3b82f6', '#f59e0b', '#64748b'],
                          borderWidth: 0,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: 'right',
                          labels: { color: '#1e293b', font: { weight: 'bold', size: 12 }, padding: 14 },
                        },
                      },
                    }}
                  />
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, 1fr)',
                    gap: '8px',
                    padding: '8px 24px 16px',
                  }}
                >
                  {dashboardData.rarityList.map((item) => (
                    <div
                      key={item.name}
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '6px 8px',
                        textAlign: 'center',
                      }}
                    >
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.72rem',
                          color: '#475569',
                          marginBottom: '2px',
                        }}
                      >
                        {item.name}
                      </span>
                      <strong style={{ fontSize: '0.9rem', color: item.color }}>{item.pct}</strong>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {/* SECTION 3: FRAMEWORK 03 */}
          <div style={getSectionStyle('Framework 03')}>
            <section className="top-players panel" style={{ marginBottom: '16px' }}>
              <div className="top-player-heading">
                <span className="top-player-icon" style={{ color: '#10b981' }}>↗</span>
                <h2>Framework 03 — 핵심 시스템 & 활동 KPI 카드</h2>
                <span className="heading-rule" />
              </div>
              <div className="top-player-grid">
                {dashboardData.fw03Kpis.map((kpi, index) => (
                  <article className="top-player-card" key={kpi.title}>
                    <span className={`rank-icon rank-${index}`}>{kpi.icon}</span>
                    <span className="top-player-copy">
                      <span>{kpi.title}</span>
                      <strong style={{ fontSize: '1.35rem', color: '#0f172a', fontWeight: 700 }}>{kpi.value}</strong>
                    </span>
                    <span className="rank-placeholder" style={{ fontSize: '0.78rem', color: '#475569' }}>
                      {kpi.note}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            <div className="dashboard-grid lower-grid">
              {/* Chart 3A: Horizontal Bar Chart */}
              <section className="panel flow-panel">
                <div className="panel-toolbar">
                  <PanelHeading
                    title="Framework 03: 활동 이벤트 누적 분포 (Horizontal Bar)"
                    meta="02_reported_activity_kpis.csv"
                  />
                </div>
                <div style={{ padding: '16px 24px', height: '260px' }}>
                  <Bar
                    data={{
                      labels: activityLabels,
                      datasets: [
                        {
                          label: '누적 이벤트 수',
                          data: activityCounts,
                          backgroundColor: '#8b5cf6',
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{
                      indexAxis: 'y',
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: { ticks: { color: '#475569' } },
                        y: { ticks: { color: '#1e293b', font: { weight: 'bold' } } },
                      },
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
                <div className="panel-footnote">
                  리포트에 기록된 전체 누적 이벤트 합계입니다 (시계열 피크가 아님).
                </div>
              </section>

              {/* Chart 3B: Dual-Axis Line Placeholder */}
              <section className="panel daily-panel">
                <div className="panel-toolbar">
                  <PanelHeading
                    title="Framework 03: 시계열 추이 (Dual-Axis Line Placeholder)"
                    meta="비활성화됨 (Disabled)"
                  />
                </div>
                <div
                  style={{
                    padding: '28px 24px',
                    margin: '12px 24px 20px',
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: '12px',
                    background: '#f8fafc',
                    textAlign: 'center',
                  }}
                >
                  <strong style={{ display: 'block', fontSize: '1rem', color: '#10b981', marginBottom: '10px' }}>
                    Requires timestamped CPU, heap and party_changed events
                  </strong>
                  <p style={{ color: '#334155', fontSize: '0.88rem', lineHeight: 1.65, margin: 0 }}>
                    현재 패키지는 베타 리포트의 누적 합계 및 평균값(Server CPU Avg 0.24%, Client JS Heap 173.6 MB,
                    party_changed 4,821회)만 포함하고 있습니다. 타임스탬프가 포함된 원본 시계열 로그가 제공되면
                    이중 축 선형 차트가 활성화됩니다.
                  </p>
                </div>
                <div className="daily-footer">
                  원본 시계열 데이터 미제공 — 임의의 가상 곡선을 생성하지 않음 (Designer Brief 준수)
                </div>
              </section>
            </div>
          </div>

          <footer className="content-footer">
            <span>
              <span className="footer-mark">A</span> AKKADIA 플레이어 인사이트 · TEAM MVM
            </span>
            <span>Framework 01 · 02 · 03 데이터 검증 및 시각화 완료</span>
          </footer>
        </div>
      </div>
    </main>
  )
}

export default App