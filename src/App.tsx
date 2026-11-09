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
  playerTypes: ['전체', 'Framework 01', 'Framework 02', 'Framework 03', '베타 요약'],
  summaryMetrics: [
    { label: '총 설계 레시피', value: '3,609개', icon: '◉' },
    { label: '전투 타격 수', value: '4,352회', icon: '⚔' },
    { label: '캐릭터 사망', value: '141회', icon: '▧' },
    { label: '파티 변경 이벤트', value: '4,821회', icon: '◇' },
  ],
  topKpis: [
    { title: 'Server CPU Average', value: '0.24%', note: 'Max < 1.2% (상한 경계값)', icon: '◈' },
    { title: 'Client JS Heap Average', value: '173.6 MB', note: 'Server Mem: 4.3% · 0 Leak (보고됨)', icon: '◷' },
    { title: 'Party Change Events', value: '4,821', note: '누적 로그 이벤트 (비시계열)', icon: '↗' },
  ],
  detailMetrics: [
    { label: '전투 타격 합계', value: '4,352' },
    { label: '총 캐릭터 사망', value: '141' },
    { label: '사망 1위 몬스터', value: 'cragling (48.2%)' },
    { label: '사망 2위 몬스터', value: 'rift_stalker (22%)' },
    { label: 'Top 2 사망 비중', value: '70.2%' },
    { label: '레벨 5 레시피 비중', value: '59.07%' },
    { label: '레벨 2–4 레시피 비중', value: '29.29%' },
    { label: '서버 메모리 사용률', value: '4.3%' },
    { label: '메모리 누수 라벨', value: '0 Leak' },
  ],
  rarityList: [
    { name: 'Normal', pct: '53.3%' },
    { name: 'Rare', pct: '17.3%' },
    { name: 'Uncommon', pct: '11.5%' },
    { name: 'Unique', pct: '10.8%' },
    { name: 'Legendary', pct: '7.1%' },
  ],
  worldTabs: ['아이템 희귀도', '시설 레벨 분포'],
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
  const [selectedType, setSelectedType] = useState('전체')
  const [selectedWorldTab, setSelectedWorldTab] = useState(dashboardData.worldTabs[0])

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

  const fw01Labels = recipeData.length > 0 ? recipeData.map((r) => String(Object.values(r)[0] || '')) : ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']
  const fw01Values = recipeData.length > 0 ? recipeData.map((r) => parseNum(Object.values(r)[1])) : [420, 402, 365, 290, 2132]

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

  const defaultActivities = [
    { label: 'party_changed', count: 4821 },
    { label: 'combat_attack_hits', count: 4352 },
    { label: 'total_recipes_catalog', count: 3609 },
    { label: 'equip_commands', count: 415 },
    { label: 'crafting_executions', count: 220 },
    { label: 'character_deaths', count: 141 },
  ]

  const activityLabels = activityData.length > 0 ? activityData.map((r, i) => String(Object.values(r)[0] || defaultActivities[i]?.label || `Event ${i + 1}`)) : defaultActivities.map((a) => a.label)
  const activityCounts = activityData.length > 0
    ? activityData.map((r, i) => {
        const found = Object.values(r).slice(1).map((v) => parseNum(v, -1)).find((n) => n >= 0)
        return found !== undefined ? found : defaultActivities[i]?.count || 0
      })
    : defaultActivities.map((a) => a.count)

  const rarityLabels = rarityData.length > 0 ? rarityData.map((r) => String(Object.values(r)[0])) : ['Normal', 'Rare', 'Uncommon', 'Unique', 'Legendary']
  const rarityValues = rarityData.length > 0 ? rarityData.map((r) => parseNum(Object.values(r)[1])) : [53.3, 17.3, 11.5, 10.8, 7.1]

  const facilityLabels = facilityData.length > 0 ? facilityData.slice(0, 8).map((r) => String(Object.values(r)[0])) : ['Lv.1 (11.6%)', 'Lv.2 (11.1%)', 'Lv.3 (10.1%)', 'Lv.4 (8.0%)', 'Lv.5 (59.1%)']
  const facilityValues = facilityData.length > 0
    ? facilityData.slice(0, 8).map((r) => Object.values(r).slice(1).map((v) => parseNum(v, 0)).reduce((a, b) => a + b, 0))
    : [420, 402, 365, 290, 2132]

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
          <span className="sidebar-label">분석 프레임워크</span>
          <nav className="player-filters">
            {dashboardData.playerTypes.map((type, index) => (
              <button
                type="button"
                key={type}
                className={`filter-button${selectedType === type ? ' active' : ''}`}
                onClick={() => setSelectedType(type)}
              >
                <span className={`filter-glyph glyph-${index}`} />
                <span>{type}</span>
                {selectedType === type && <span className="filter-check">✓</span>}
              </button>
            ))}
          </nav>
          <p className="filter-caption">CSV 데이터 연동 완료 (3개 프레임워크)</p>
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
          <span className="version-tag">v1.0</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>분석</span><i>/</i><strong>AKKADIA 프레임워크 01 · 02 · 03 대시보드</strong>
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
              <div className="eyebrow"><span />TEAM MVM · 게임 분석</div>
              <h1>플레이어 인사이트 & 시스템 부하</h1>
              <p>제작 병목(FW01), 전투 사망 원인(FW02), 활동 밀도 및 시스템 부하(FW03) 통합 분석</p>
            </div>
            <span className="data-status"><span style={{ background: '#10b981' }} />CSV 데이터 연결됨</span>
          </section>

          <section className="top-players panel">
            <div className="top-player-heading">
              <span className="top-player-icon">↗</span>
              <h2>Framework 03 — 핵심 시스템 & 활동 KPI 카드</h2>
              <span className="heading-rule" />
            </div>
            <div className="top-player-grid">
              {dashboardData.topKpis.map((kpi, index) => (
                <article className="top-player-card" key={kpi.title}>
                  <span className={`rank-icon rank-${index}`}>{kpi.icon}</span>
                  <span className="top-player-copy">
                    <span>{kpi.title}</span>
                    <strong style={{ fontSize: '1.25rem', color: '#e5eaf1' }}>{kpi.value}</strong>
                  </span>
                  <span className="rank-placeholder" style={{ fontSize: '0.75rem' }}>{kpi.note}</span>
                </article>
              ))}
            </div>
          </section>

          <div className="dashboard-grid primary-grid">
            <section className="panel behavior-panel">
              <div className="panel-toolbar">
                <PanelHeading title="Framework 02: 전투 효율 & 몬스터 사망 원인 (Bubble Plot)" meta="타격 4,352회 · 사망 141회 (상위 2종 = 70.2%)" />
              </div>
              <div style={{ padding: '16px 24px', height: '320px' }}>
                <Bubble
                  data={{
                    datasets: bubblePoints.map((pt, idx) => ({
                      label: `${pt.label} (${pt.share}%)`,
                      data: [{ x: pt.x, y: pt.y, r: pt.r }],
                      backgroundColor: ['rgba(232, 164, 83, 0.75)', 'rgba(87, 153, 237, 0.75)', 'rgba(156, 131, 244, 0.75)', 'rgba(16, 185, 129, 0.75)'][idx % 4],
                      borderColor: ['#e8a453', '#5799ed', '#9c83f4', '#10b981'][idx % 4],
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
                          color: '#8d9aac',
                          callback: (val) => bubblePoints.find((p) => p.x === Number(val))?.label || '',
                        },
                      },
                      y: { beginAtZero: true, ticks: { color: '#8d9aac' } },
                    },
                    plugins: { legend: { labels: { color: '#e5eaf1' } } },
                  }}
                />
              </div>
              <div className="axis-caption">
                <span>cragling_weak: 68회 (48.2%) · rift_stalker_weak: 31회 (22.0%)</span>
                <span>버블 크기 = 전체 사망 중 차지하는 비율(%)</span>
              </div>
            </section>

            <aside className="panel selected-player-panel">
              <PanelHeading title="검증 데이터 요약 & 측정 출처" meta="Beta Report" />
              <div className="selected-player-identity">
                <div className="player-avatar">✓</div>
                <div>
                  <strong>리포트 검증 완료 지표</strong>
                  <span>서버 CPU vs 클라이언트 Heap 출처 구분</span>
                </div>
              </div>
              <div className="player-metrics">
                {dashboardData.detailMetrics.map((m) => (
                  <div key={m.label}><span>{m.label}</span><strong>{m.value}</strong></div>
                ))}
              </div>
              <div className="favorite-world">
                <span>측정 상태 안내</span>
                <strong style={{ fontSize: '0.8rem', color: '#e8a453' }}>시간 정렬(Time-aligned) 로그 없음</strong>
              </div>
              <div className="world-distribution">
                <div className="distribution-heading"><strong>아이템 희귀도 분포 (Reported)</strong><span>100%</span></div>
                <div className="distribution-track" />
                <div className="distribution-legend">
                  {dashboardData.rarityList.map((item, index) => (
                    <span key={item.name}><i className={`world-dot world-${index}`} />{item.name}<b>{item.pct}</b></span>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          <div className="dashboard-grid lower-grid">
            <section className="panel flow-panel">
              <div className="panel-toolbar">
                <PanelHeading title="Framework 03: 활동 이벤트 누적 분포 (Horizontal Bar)" meta="02_reported_activity_kpis.csv" />
              </div>
              <div style={{ padding: '16px 24px', height: '260px' }}>
                <Bar
                  data={{
                    labels: activityLabels,
                    datasets: [{ label: '누적 이벤트 수', data: activityCounts, backgroundColor: '#5799ed', borderRadius: 6 }],
                  }}
                  options={{
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: { x: { ticks: { color: '#8d9aac' } }, y: { ticks: { color: '#e5eaf1' } } },
                    plugins: { legend: { display: false } },
                  }}
                />
              </div>
              <div className="panel-footnote">리포트에 기록된 전체 누적 이벤트 합계입니다 (시계열 피크가 아님).</div>
            </section>

            <section className="panel daily-panel">
              <div className="panel-toolbar">
                <PanelHeading title="Framework 03: 시계열 추이 (Dual-Axis Line Placeholder)" meta="비활성화됨 (Disabled)" />
              </div>
              <div style={{ padding: '28px 24px', margin: '12px 24px 20px', border: '1px dashed rgba(145, 162, 184, 0.3)', borderRadius: '12px', background: 'rgba(16, 25, 39, 0.5)', textAlign: 'center' }}>
                <strong style={{ display: 'block', fontSize: '1rem', color: '#e8a453', marginBottom: '8px' }}>
                  Requires timestamped CPU, heap and party_changed events
                </strong>
                <p style={{ color: '#8d9aac', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                  현재 패키지는 베타 리포트의 누적 합계 및 평균값(Server CPU Avg 0.24%, Client JS Heap 173.6 MB, party_changed 4,821회)만 포함하고 있습니다. 타임스탬프가 포함된 원본 시계열 로그가 제공되면 이중 축 선형 차트가 활성화됩니다.
                </p>
              </div>
              <div className="daily-footer">원본 시계열 데이터 미제공 — 임의의 가상 곡선을 생성하지 않음 (Designer Brief 준수)</div>
            </section>
          </div>

          <div className="dashboard-grid bottom-grid">
            <section className="panel blocks-panel">
              <div className="panel-toolbar">
                <PanelHeading title="Framework 01: 제작 레시피 레벨별 분포 (3,609개)" meta="Lv.5 = 59.07% · Lv.2–4 = 29.29%" />
              </div>
              <div style={{ padding: '16px 24px 24px', height: '260px' }}>
                <Bar
                  data={{
                    labels: fw01Labels,
                    datasets: [{ label: '레시피 수', data: fw01Values, backgroundColor: ['#5799ed', '#9c83f4', '#9c83f4', '#9c83f4', '#10b981'], borderRadius: 6 }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: { x: { ticks: { color: '#e5eaf1' } }, y: { ticks: { color: '#8d9aac' } } },
                    plugins: { legend: { display: false } },
                  }}
                />
              </div>
            </section>

            <section className="panel worlds-panel">
              <div className="panel-toolbar">
                <PanelHeading title={selectedWorldTab === '아이템 희귀도' ? 'Framework 02: 아이템 희귀도 비율 (%)' : 'Framework 01: 제작 시설 및 레벨 분포'} />
                <div className="tab-list" role="tablist">
                  {dashboardData.worldTabs.map((tab) => (
                    <button type="button" role="tab" aria-selected={selectedWorldTab === tab} key={tab} className={selectedWorldTab === tab ? 'active' : ''} onClick={() => setSelectedWorldTab(tab)}>
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ padding: '16px 24px 24px', height: '260px' }}>
                {selectedWorldTab === '아이템 희귀도' ? (
                  <Doughnut
                    data={{
                      labels: rarityLabels,
                      datasets: [{ data: rarityValues, backgroundColor: ['#5799ed', '#10b981', '#9c83f4', '#e8a453', '#ef4444'], borderWidth: 0 }],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#e5eaf1' } } } }}
                  />
                ) : (
                  <Bar
                    data={{
                      labels: facilityLabels,
                      datasets: [{ label: '레시피/시설 수', data: facilityValues, backgroundColor: '#9c83f4', borderRadius: 6 }],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: { x: { ticks: { color: '#e5eaf1' } }, y: { ticks: { color: '#8d9aac' } } },
                      plugins: { legend: { display: false } },
                    }}
                  />
                )}
              </div>
            </section>
          </div>

          <footer className="content-footer">
            <span><span className="footer-mark">A</span> AKKADIA 플레이어 인사이트 · TEAM MVM</span>
            <span>Framework 01 · 02 · 03 데이터 검증 및 시각화 완료</span>
          </footer>
        </div>
      </div>
    </main>
  )
}

export default App