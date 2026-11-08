import { useState, useEffect } from 'react'
import './App.css'
import Papa from 'papaparse';
import recipeLevelsUrl from './data/01_recipe_levels.csv?url';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const dashboardData = {
  team: 'TEAM MVM',
  title: 'AKKADIA',
  subtitle: '플레이어 인사이트',
  playerTypes: ['전체', '빌더', '전투가', '탐험가', '짧은 방문'],
  summaryLabels: ['활성 플레이어', '전체 플레이 시간', '블록 설치', '던전 생성'],
  topCategories: ['블록 설치', '몬스터 처치', '플레이 시간'],
  playerMetrics: [
    '플레이 시간',
    '활동 일수',
    '방문 지역',
    '블록 설치',
    '블록 채굴',
    '공격',
    '처치',
    '제작',
    '퀘스트 완료',
  ],
  worldTypes: ['허브', '개인 월드', '던전', '도서관', '기타'],
  worldTabs: ['플레이 시간', '플레이어', '블록'],
  chartLabels: {
    behavior: '행동 맵',
    flow: '플레이 흐름',
    daily: '일별 활성 플레이어',
    blocks: '블록',
    worlds: '월드',
  },
  emptyState: '데이터가 아직 없습니다',
  emptyHint: '데이터를 연결하면 이곳에 표시됩니다.',
}

function EmptyState({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`empty-state${compact ? ' compact' : ''}`}>
      <span className="empty-mark" aria-hidden="true">
        <span />
      </span>
      <strong>{dashboardData.emptyState}</strong>
      <p>{dashboardData.emptyHint}</p>
    </div>
  )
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

function App() {
  const [selectedType, setSelectedType] = useState('전체')
  const [selectedWorldTab, setSelectedWorldTab] = useState(dashboardData.worldTabs[0])
  const [recipeData, setRecipeData] = useState<Record<string, string>[]>([])

  useEffect(() => {
    Papa.parse<Record<string, string>>(recipeLevelsUrl, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        console.log('Dữ liệu Framework 01 (Recipe) đã dịch xong:', results.data)
        setRecipeData(results.data)
      },
      error: (err) => {
        console.error('Lỗi khi đọc file CSV:', err)
      },
    })
  }, [])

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
          <span className="sidebar-label">플레이어 유형</span>
          <nav className="player-filters" aria-label="플레이어 유형 선택">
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
          <p className="filter-caption">데이터 연결 대기 중</p>
        </section>

        <div className="sidebar-rule" />

        <section className="period-section">
          <span className="sidebar-label">분석 기간</span>
          <div className="period-box">
            <span className="period-icon">▦</span>
            <span>
              <strong>기간 미설정</strong>
              <small>베타 데이터 대기 중</small>
            </span>
            <span className="period-chevron">⌄</span>
          </div>
        </section>

        <div className="sidebar-rule" />

        <section className="sidebar-summary" aria-label="요약 지표">
          <span className="sidebar-label">요약</span>
          {dashboardData.summaryLabels.map((label, index) => (
            <div className="summary-row" key={label}>
              <span className={`summary-icon summary-icon-${index}`}>{['◉', '◷', '▧', '◇'][index]}</span>
              <span>{label}</span>
              <strong>—</strong>
            </div>
          ))}
        </section>

        <div className="sidebar-bottom">
          <span className="connection-indicator" />
          <span>데이터 연결 대기 중</span>
          <span className="version-tag">v0.8</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>분석</span><i>/</i><strong>플레이어 인사이트</strong></div>
          <div className="topbar-actions">
            <span className="beta-tag">베타 환경</span>
            <span className="topbar-divider" />
            <button type="button" className="refresh-button" aria-label="데이터 새로고침" title="데이터 연결 대기 중">
              <span>↻</span>
            </button>
            <span className="avatar">A</span>
          </div>
        </header>

        <div className="content">
          <section className="page-title-row">
            <div>
              <div className="eyebrow"><span />게임 분석</div>
              <h1>플레이어 인사이트</h1>
              <p>플레이어 행동과 월드 활동을 살펴보세요.</p>
            </div>
            <span className="data-status"><span />실시간 데이터 연동 대기 중</span>
          </section>

          <section className="top-players panel">
            <div className="top-player-heading">
              <span className="top-player-icon">↗</span>
              <h2>카테고리별 최고 플레이어</h2>
              <span className="heading-rule" />
            </div>
            <div className="top-player-grid">
              {dashboardData.topCategories.map((category, index) => (
                <article className="top-player-card" key={category}>
                  <span className={`rank-icon rank-${index}`}>{['◈', '⚔', '◷'][index]}</span>
                  <span className="top-player-copy">
                    <span>{category}</span>
                    <strong>—</strong>
                  </span>
                  <span className="rank-placeholder">—</span>
                </article>
              ))}
            </div>
          </section>

          <div className="dashboard-grid primary-grid">
            <section className="panel behavior-panel">
              <div className="panel-toolbar">
                <PanelHeading title={dashboardData.chartLabels.behavior} meta="크기 = 플레이 시간" />
                <button type="button" className="layer-button" disabled>
                  <span className="layer-icon">◉</span>레이어 · 플레이 시간<span className="chevron">⌄</span>
                </button>
              </div>
              <div className="behavior-legend">
                {dashboardData.playerTypes.slice(1).map((type, index) => (
                  <span key={type}><i className={`legend-point point-${index}`} />{type}</span>
                ))}
              </div>
              <div className="scatter-placeholder">
                <div className="axis-y"><span>탐험</span><span className="axis-y-line" /></div>
                <div className="plot-area"><EmptyState compact /></div>
                <div className="axis-x"><span className="axis-line" /><span>건축</span></div>
              </div>
              <div className="axis-caption"><span>방문 지역 · 탐험</span><span>블록 설치 · 건축</span></div>
            </section>

            <aside className="panel selected-player-panel">
              <PanelHeading title="선택된 플레이어" meta="—" />
              <div className="selected-player-identity">
                <div className="player-avatar">?</div>
                <div><strong>플레이어 미선택</strong><span>프로필 정보 대기 중</span></div>
              </div>
              <div className="player-metrics">
                {dashboardData.playerMetrics.map((metric) => (
                  <div key={metric}><span>{metric}</span><strong>—</strong></div>
                ))}
              </div>
              <div className="favorite-world"><span>선호 월드 유형</span><strong>—</strong></div>
              <div className="world-distribution">
                <div className="distribution-heading"><strong>월드 유형 분포</strong><span>—</span></div>
                <div className="distribution-track" />
                <div className="distribution-legend">
                  {dashboardData.worldTypes.map((world, index) => (
                    <span key={world}><i className={`world-dot world-${index}`} />{world}<b>—</b></span>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          <div className="dashboard-grid lower-grid">
            <section className="panel flow-panel">
              <div className="panel-toolbar">
                <PanelHeading title={dashboardData.chartLabels.flow} />
                <div className="flow-actions">
                  <span className="flow-selection">플레이어 미선택</span>
                  <button type="button" className="reset-button" disabled>초기화</button>
                </div>
              </div>
              <div className="flow-canvas">
                <EmptyState compact />
              </div>
              <div className="panel-footnote">플레이 시간에 따라 흐름의 두께가 표시됩니다.</div>
            </section>

            <section className="panel daily-panel">
              <div className="panel-toolbar">
                <PanelHeading title={dashboardData.chartLabels.daily} />
                <button type="button" className="layer-button" disabled>순서 · 날짜<span className="chevron">⌄</span></button>
              </div>
              <div className="daily-legend">
                {dashboardData.playerTypes.slice(1).map((type, index) => (
                  <span key={type}><i className={`legend-point point-${index}`} />{type}</span>
                ))}
              </div>
              <div className="daily-chart">
                <div className="daily-y-labels"><span>—</span><span>—</span><span>—</span></div>
                <div className="daily-plot"><EmptyState compact /><div className="daily-axis" /></div>
              </div>
              <div className="daily-footer">일별 데이터 대기 중</div>
            </section>
          </div>

          <div className="dashboard-grid bottom-grid">
            <section className="panel blocks-panel">
              <div className="panel-toolbar">
                <PanelHeading title={dashboardData.chartLabels.blocks} />
                <div className="mini-tabs">
                  {dashboardData.playerTypes.slice(1).map((type) => (
                    <button type="button" key={type} className={selectedType === type ? 'selected' : ''} onClick={() => setSelectedType(type)}>{type}</button>
                  ))}
                </div>
              </div>

              <div style={{ padding: '16px 24px 24px', height: '260px' }}>
                {recipeData.length > 0 ? (
                  <Bar
                    data={{
                      labels: recipeData.map((row) => String(Object.values(row)[0])),
                      datasets: [
                        {
                          label: 'Số lượng công thức',
                          data: recipeData.map((row) => Number(Object.values(row)[1])),
                          backgroundColor: '#10b981',
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                      },
                    }}
                  />
                ) : (
                  <EmptyState />
                )}
              </div>
            </section>

            <section className="panel worlds-panel">
              <div className="panel-toolbar">
                <PanelHeading title={dashboardData.chartLabels.worlds} />
                <div className="tab-list" role="tablist" aria-label="월드 분류">
                  {dashboardData.worldTabs.map((tab) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedWorldTab === tab}
                      key={tab}
                      className={selectedWorldTab === tab ? 'active' : ''}
                      onClick={() => setSelectedWorldTab(tab)}
                    >{tab}</button>
                  ))}
                </div>
              </div>
              <EmptyState />
            </section>
          </div>

          <footer className="content-footer">
            <span><span className="footer-mark">A</span> AKKADIA 플레이어 인사이트</span>
            <span>데이터 연결 후 분석 정보가 표시됩니다.</span>
          </footer>
        </div>
      </div>
    </main>
  )
}

export default App