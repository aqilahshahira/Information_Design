import { useState, useEffect, useRef, type MouseEvent as ReactMouseEvent } from 'react'
import './App.css'
import Papa from 'papaparse'
import * as d3 from 'd3'
import {
  CraftingDesignFilters,
  CraftingDesignOverview,
  type CraftingLevel,
  type CraftingStation,
} from './CraftingDesignDashboard'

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

type CraftingNodeType = 'material' | 'block' | 'equipment'

type CraftingNode = {
  id: string
  type: CraftingNodeType
  out: number
  inn: number
  x?: number
  y?: number
  vx?: number
  vy?: number
  fx?: number | null
  fy?: number | null
}

type CraftingLink = {
  source: string | CraftingNode
  target: string | CraftingNode
  weight: number
}

const craftingNodeColors: Record<CraftingNodeType, string> = {
  material: '#e08a3c',
  block: '#3b6ea8',
  equipment: '#c4566b',
}

const craftingDependencyNetwork = {
  nodes: [
    ['Abyss Ichor', 'material', 2, 3],
    ['Black Dye', 'material', 0, 3],
    ['Block Gold', 'block', 1, 1],
    ['Block Redstone', 'block', 1, 1],
    ['Blue Dye', 'material', 0, 1],
    ['Bulb Clean White', 'block', 0, 2],
    ['Charged Core', 'material', 1, 2],
    ['Coal', 'material', 7, 0],
    ['Diamond', 'material', 7, 1],
    ['Diamond Axe', 'equipment', 0, 5],
    ['Diamond Block', 'block', 1, 1],
    ['Diamond Pickaxe', 'equipment', 0, 5],
    ['Diamond Sword', 'equipment', 0, 5],
    ['Flint', 'material', 0, 2],
    ['Glass', 'block', 1, 5],
    ['Glowstone Dust', 'material', 1, 2],
    ['Gold Ingot', 'material', 6, 2],
    ['Golden Axe', 'equipment', 0, 5],
    ['Golden Sword', 'equipment', 0, 5],
    ['Guardian Alloy', 'material', 1, 4],
    ['Iron Axe', 'equipment', 0, 5],
    ['Iron Block', 'block', 1, 1],
    ['Iron Ingot', 'material', 9, 4],
    ['Iron Pickaxe', 'equipment', 0, 5],
    ['Iron Shovel', 'equipment', 0, 5],
    ['Iron Sword', 'equipment', 0, 5],
    ['Lapis Lazuli', 'material', 15, 0],
    ['Leather', 'material', 0, 2],
    ['Living Resin', 'material', 1, 3],
    ['Magenta Dye', 'material', 0, 1],
    ['Netherite Ingot', 'material', 2, 1],
    ['Netherite Shovel', 'equipment', 0, 5],
    ['Pink Dye', 'material', 1, 2],
    ['Planks Acacia', 'block', 5, 0],
    ['Planks Jungle', 'block', 5, 0],
    ['Planks Mangrove', 'block', 5, 0],
    ['Planks Oak', 'block', 9, 0],
    ['Planks Pale Oak', 'block', 5, 0],
    ['Plant Fiber', 'material', 21, 0],
    ['Red Dye', 'material', 1, 0],
    ['Redstone', 'material', 15, 1],
    ['Rift Filament', 'material', 0, 4],
    ['Sand', 'block', 2, 0],
    ['Stick', 'material', 58, 5],
    ['Stone', 'block', 1, 1],
    ['Terracotta', 'block', 0, 1],
    ['White Dye', 'material', 1, 0],
    ['Wooden Axe', 'equipment', 0, 20],
    ['Wooden Pickaxe', 'equipment', 0, 20],
    ['Wooden Shovel', 'equipment', 0, 20],
    ['Wooden Sword', 'equipment', 0, 20],
  ] as Array<[string, CraftingNodeType, number, number]>,
  links: [
    ['Abyss Ichor', 'Black Dye', 2],
    ['Block Gold', 'Gold Ingot', 1],
    ['Block Redstone', 'Redstone', 1],
    ['Charged Core', 'Glowstone Dust', 1],
    ['Coal', 'Glass', 3],
    ['Coal', 'Gold Ingot', 1],
    ['Coal', 'Iron Ingot', 1],
    ['Coal', 'Stone', 1],
    ['Coal', 'Terracotta', 1],
    ['Diamond', 'Diamond Axe', 2],
    ['Diamond', 'Diamond Block', 1],
    ['Diamond', 'Diamond Pickaxe', 2],
    ['Diamond', 'Diamond Sword', 2],
    ['Diamond Block', 'Diamond', 1],
    ['Glass', 'Bulb Clean White', 1],
    ['Glowstone Dust', 'Bulb Clean White', 1],
    ['Gold Ingot', 'Block Gold', 1],
    ['Gold Ingot', 'Golden Axe', 2],
    ['Gold Ingot', 'Golden Sword', 2],
    ['Gold Ingot', 'Netherite Ingot', 1],
    ['Guardian Alloy', 'Iron Ingot', 1],
    ['Iron Block', 'Iron Ingot', 1],
    ['Iron Ingot', 'Iron Axe', 2],
    ['Iron Ingot', 'Iron Block', 1],
    ['Iron Ingot', 'Iron Pickaxe', 2],
    ['Iron Ingot', 'Iron Shovel', 2],
    ['Iron Ingot', 'Iron Sword', 2],
    ['Lapis Lazuli', 'Blue Dye', 1],
    ['Lapis Lazuli', 'Diamond Axe', 1],
    ['Lapis Lazuli', 'Diamond Pickaxe', 1],
    ['Lapis Lazuli', 'Diamond Sword', 1],
    ['Lapis Lazuli', 'Golden Axe', 1],
    ['Lapis Lazuli', 'Golden Sword', 1],
    ['Lapis Lazuli', 'Iron Axe', 1],
    ['Lapis Lazuli', 'Iron Pickaxe', 1],
    ['Lapis Lazuli', 'Iron Shovel', 1],
    ['Lapis Lazuli', 'Iron Sword', 1],
    ['Lapis Lazuli', 'Netherite Shovel', 1],
    ['Lapis Lazuli', 'Wooden Axe', 1],
    ['Lapis Lazuli', 'Wooden Pickaxe', 1],
    ['Lapis Lazuli', 'Wooden Shovel', 1],
    ['Lapis Lazuli', 'Wooden Sword', 1],
    ['Living Resin', 'Leather', 1],
    ['Netherite Ingot', 'Netherite Shovel', 2],
    ['Pink Dye', 'Magenta Dye', 1],
    ['Planks Acacia', 'Stick', 1],
    ['Planks Acacia', 'Wooden Axe', 1],
    ['Planks Acacia', 'Wooden Pickaxe', 1],
    ['Planks Acacia', 'Wooden Shovel', 1],
    ['Planks Acacia', 'Wooden Sword', 1],
    ['Planks Jungle', 'Stick', 1],
    ['Planks Jungle', 'Wooden Axe', 1],
    ['Planks Jungle', 'Wooden Pickaxe', 1],
    ['Planks Jungle', 'Wooden Shovel', 1],
    ['Planks Jungle', 'Wooden Sword', 1],
    ['Planks Mangrove', 'Stick', 1],
    ['Planks Mangrove', 'Wooden Axe', 1],
    ['Planks Mangrove', 'Wooden Pickaxe', 1],
    ['Planks Mangrove', 'Wooden Shovel', 1],
    ['Planks Mangrove', 'Wooden Sword', 1],
    ['Planks Oak', 'Stick', 1],
    ['Planks Oak', 'Wooden Axe', 2],
    ['Planks Oak', 'Wooden Pickaxe', 2],
    ['Planks Oak', 'Wooden Shovel', 2],
    ['Planks Oak', 'Wooden Sword', 2],
    ['Planks Pale Oak', 'Stick', 1],
    ['Planks Pale Oak', 'Wooden Axe', 1],
    ['Planks Pale Oak', 'Wooden Pickaxe', 1],
    ['Planks Pale Oak', 'Wooden Shovel', 1],
    ['Planks Pale Oak', 'Wooden Sword', 1],
    ['Plant Fiber', 'Abyss Ichor', 3],
    ['Plant Fiber', 'Black Dye', 1],
    ['Plant Fiber', 'Charged Core', 2],
    ['Plant Fiber', 'Flint', 1],
    ['Plant Fiber', 'Glowstone Dust', 1],
    ['Plant Fiber', 'Guardian Alloy', 4],
    ['Plant Fiber', 'Iron Ingot', 1],
    ['Plant Fiber', 'Leather', 1],
    ['Plant Fiber', 'Living Resin', 3],
    ['Plant Fiber', 'Rift Filament', 4],
    ['Red Dye', 'Pink Dye', 1],
    ['Redstone', 'Block Redstone', 1],
    ['Redstone', 'Diamond Axe', 1],
    ['Redstone', 'Diamond Pickaxe', 1],
    ['Redstone', 'Diamond Sword', 1],
    ['Redstone', 'Golden Axe', 1],
    ['Redstone', 'Golden Sword', 1],
    ['Redstone', 'Iron Axe', 1],
    ['Redstone', 'Iron Pickaxe', 1],
    ['Redstone', 'Iron Shovel', 1],
    ['Redstone', 'Iron Sword', 1],
    ['Redstone', 'Netherite Shovel', 1],
    ['Redstone', 'Wooden Axe', 1],
    ['Redstone', 'Wooden Pickaxe', 1],
    ['Redstone', 'Wooden Shovel', 1],
    ['Redstone', 'Wooden Sword', 1],
    ['Sand', 'Glass', 2],
    ['Stick', 'Diamond Axe', 1],
    ['Stick', 'Diamond Pickaxe', 1],
    ['Stick', 'Diamond Sword', 1],
    ['Stick', 'Golden Axe', 1],
    ['Stick', 'Golden Sword', 1],
    ['Stick', 'Iron Axe', 1],
    ['Stick', 'Iron Pickaxe', 1],
    ['Stick', 'Iron Shovel', 1],
    ['Stick', 'Iron Sword', 1],
    ['Stick', 'Netherite Shovel', 1],
    ['Stick', 'Wooden Axe', 12],
    ['Stick', 'Wooden Pickaxe', 12],
    ['Stick', 'Wooden Shovel', 12],
    ['Stick', 'Wooden Sword', 12],
    ['Stone', 'Flint', 1],
    ['White Dye', 'Pink Dye', 1],
  ] as Array<[string, string, number]>,
}

type SupplyNode = {
  id: string
  label: string
  column: 0 | 1
  inbound: number
  outbound: number
  value: number
  x: number
  y: number
  height: number
  sourceOffset: number
  targetOffset: number
}

type SupplyLink = {
  source: SupplyNode
  target: SupplyNode
  item: string
  amount: number
  width: number
  sourceY: number
  targetY: number
}

const supplyChainMonsters = [
  'rift_stalker_weak', 'blink_imp', 'rift_stalker_strong', 'cragling_weak',
  'melee_zombie', 'small_zombie', 'rush_imp', 'rootwalker_weak', 'other_monsters',
]
const supplyChainItems = [
  'Living Resin', 'Rune Bone', 'Vital Spore', 'Iron Nugget', 'Crag Heart',
  'Ancient Dust', 'Gold Nugget', 'Hardened Carapace', 'Monster Essence',
  'Log Oak', 'Coal Ore', 'Guardian Alloy', 'Log Acacia', 'Plant Daisy',
]
const supplyChainDrops: Array<[string, string, number]> = [
  ['rootwalker_weak', 'Living Resin', 3342], ['small_zombie', 'Living Resin', 4627],
  ['small_zombie', 'Rune Bone', 1390], ['cragling_weak', 'Living Resin', 4923],
  ['cragling_weak', 'Crag Heart', 1468], ['cragling_weak', 'Iron Nugget', 951],
  ['rift_stalker_weak', 'Living Resin', 8831], ['rift_stalker_weak', 'Rune Bone', 2612],
  ['rift_stalker_weak', 'Iron Nugget', 1771], ['rootwalker_weak', 'Iron Nugget', 608],
  ['small_zombie', 'Iron Nugget', 928], ['rootwalker_weak', 'Hardened Carapace', 1031],
  ['rush_imp', 'Living Resin', 2821], ['rush_imp', 'Crag Heart', 886],
  ['rush_imp', 'Guardian Alloy', 288], ['rush_imp', 'Iron Nugget', 552],
  ['rush_imp', 'Gold Nugget', 231], ['blink_imp', 'Living Resin', 6096],
  ['blink_imp', 'Ancient Dust', 574], ['blink_imp', 'Vital Spore', 2162],
  ['blink_imp', 'Gold Nugget', 504], ['blink_imp', 'Iron Nugget', 1135],
  ['other_monsters', 'Living Resin', 13785], ['other_monsters', 'Iron Nugget', 2954],
  ['other_monsters', 'Rune Bone', 2880], ['rush_imp', 'Vital Spore', 990],
  ['blink_imp', 'Rune Bone', 1879], ['other_monsters', 'Log Acacia', 846],
  ['other_monsters', 'Log Oak', 1914], ['other_monsters', 'Plant Daisy', 665],
  ['other_monsters', 'Vital Spore', 4507], ['other_monsters', 'Ancient Dust', 859],
  ['other_monsters', 'Hardened Carapace', 1031], ['other_monsters', 'Gold Nugget', 835],
  ['melee_zombie', 'Living Resin', 3558], ['melee_zombie', 'Ancient Dust', 364],
  ['rift_stalker_strong', 'Living Resin', 2596], ['rift_stalker_strong', 'Ancient Dust', 566],
  ['melee_zombie', 'Gold Nugget', 296], ['melee_zombie', 'Vital Spore', 1220],
  ['melee_zombie', 'Iron Nugget', 647], ['rift_stalker_strong', 'Monster Essence', 813],
  ['rift_stalker_strong', 'Vital Spore', 1762], ['rift_stalker_strong', 'Gold Nugget', 332],
  ['rift_stalker_strong', 'Iron Nugget', 661], ['rift_stalker_strong', 'Rune Bone', 823],
  ['other_monsters', 'Monster Essence', 1148], ['melee_zombie', 'Rune Bone', 1090],
  ['other_monsters', 'Coal Ore', 1168], ['other_monsters', 'Guardian Alloy', 591],
  ['other_monsters', 'Crag Heart', 315],
]
const supplyChainGraph = (() => {
  const columns = [
    supplyChainMonsters.map((name) => ({
      id: `m:${name}`,
      label: name === 'other_monsters' ? 'Other monsters' : name.replace(/_/g, ' '),
      column: 0 as const,
      inbound: 0, outbound: 0, value: 0, x: 250, y: 0, height: 0,
      sourceOffset: 0, targetOffset: 0,
    })),
    supplyChainItems.map((name) => ({
      id: `i:${name}`,
      label: name,
      column: 1 as const,
      inbound: 0, outbound: 0, value: 0, x: 750, y: 0, height: 0,
      sourceOffset: 0, targetOffset: 0,
    })),
  ]
  const nodes = columns.flat()
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const links: SupplyLink[] = supplyChainDrops.map(([monster, item, amount]) => ({
    source: nodeById.get(`m:${monster}`)!,
    target: nodeById.get(`i:${item}`)!,
    item,
    amount,
    width: 0,
    sourceY: 0,
    targetY: 0,
  }))

  links.forEach((link) => {
    link.source.outbound += link.amount
    link.target.inbound += link.amount
  })
  nodes.forEach((node) => {
    node.value = Math.max(node.inbound, node.outbound, 1)
  })

  const height = 640
  const padding = 8
  const availableHeight = height - 28
  const scale = Math.min(...columns.map((column) =>
    (availableHeight - padding * (column.length - 1)) /
    column.reduce((sum, node) => sum + node.value, 0),
  ))

  columns.forEach((column) => {
    column.sort((a, b) => b.value - a.value)
    column.forEach((node) => {
      node.height = Math.max(node.value * scale, 3)
    })
    const usedHeight = column.reduce((sum, node) => sum + node.height, 0) + padding * (column.length - 1)
    let y = 14 + (availableHeight - usedHeight) / 2
    column.forEach((node) => {
      node.y = y
      y += node.height + padding
    })
  })

  links.sort((a, b) => a.target.y - b.target.y)
  links.forEach((link) => {
    link.width = link.amount * scale
    link.sourceY = link.source.y + link.source.sourceOffset + link.width / 2
    link.source.sourceOffset += link.width
    link.targetY = link.target.y + link.target.targetOffset + link.width / 2
    link.target.targetOffset += link.width
  })

  return { nodes, links, height }
})()

function IngredientSupplyChain() {
  const graphRef = useRef<HTMLDivElement | null>(null)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [hoveredLink, setHoveredLink] = useState<number | null>(null)
  const [tooltip, setTooltip] = useState<null | { x: number; y: number; title: string; detail: string }>(null)
  const itemPalette = ['#3b6ea8', '#e08a3c', '#4c9f70', '#c4566b', '#8a6bbf', '#c9b037', '#2f9fb5', '#b5651d', '#6f8f3a', '#d06fa1', '#5b7fbf', '#a0522d', '#3d9b8f', '#9467bd']
  const itemColors = new Map(supplyChainItems.map((item, index) => [item, itemPalette[index % itemPalette.length]]))
  const activeNodes = new Set<string>()

  if (hoveredNode) {
    activeNodes.add(hoveredNode)
    supplyChainGraph.links.forEach((link) => {
      if (link.source.id === hoveredNode) activeNodes.add(link.target.id)
      if (link.target.id === hoveredNode) activeNodes.add(link.source.id)
    })
  } else if (hoveredLink !== null) {
    const link = supplyChainGraph.links[hoveredLink]
    activeNodes.add(link.source.id)
    activeNodes.add(link.target.id)
  }

  const showTooltip = (event: ReactMouseEvent<SVGElement>, title: string, detail: string) => {
    const bounds = graphRef.current?.getBoundingClientRect()
    if (!bounds) return
    setTooltip({
      x: Math.min(event.clientX - bounds.left + 12, Math.max(0, bounds.width - 280)),
      y: Math.min(event.clientY - bounds.top + 12, Math.max(0, bounds.height - 60)),
      title,
      detail,
    })
  }
  const formatCount = (value: number) => value.toLocaleString()

  return (
    <section className="panel worlds-panel supply-chain-panel">
      <div className="supply-chain-heading">
        <div>
          <h2>Where ingredients come from</h2>
          <p>
            Monster drops flow to items. Hover or focus a monster, item or flow to inspect quantities.
          </p>
        </div>
      </div>
      <div ref={graphRef} className="supply-chain-scroll" tabIndex={0} role="region" aria-label="Ingredient supply chain graph; scroll horizontally to explore on narrow screens">
        <div className="supply-chain-column-labels" aria-hidden="true">
          <span>Monster drops</span>
          <span>Item</span>
        </div>
        <svg
          className="supply-chain-svg"
          viewBox={`0 0 1000 ${supplyChainGraph.height}`}
          role="img"
          aria-label="Flow diagram connecting monster drops to ingredients"
        >
          <title>Ingredient supply chain</title>
          <desc>Monster drop quantities flow into the items they produce.</desc>
          {supplyChainGraph.links.map((link, index) => {
            const connected = hoveredNode === null && hoveredLink === null
              ? true
              : hoveredLink === index || link.source.id === hoveredNode || link.target.id === hoveredNode
            const middleX = (link.source.x + 14 + link.target.x) / 2
            return (
              <path
                key={`${link.source.id}-${link.target.id}`}
                d={`M${link.source.x + 14},${link.sourceY} C${middleX},${link.sourceY} ${middleX},${link.targetY} ${link.target.x},${link.targetY}`}
                fill="none"
                stroke={itemColors.get(link.item)}
                strokeWidth={Math.max(link.width, 1)}
                strokeOpacity={connected ? 0.45 : 0.04}
                className="supply-chain-link"
                onMouseEnter={() => {
                  setHoveredNode(null)
                  setHoveredLink(index)
                }}
                onMouseMove={(event) => showTooltip(
                  event,
                  link.item,
                  `${link.source.label} → ${link.target.label}: ${formatCount(link.amount)} dropped`,
                )}
                onMouseLeave={() => {
                  setHoveredLink(null)
                  setTooltip(null)
                }}
              />
            )
          })}
          {supplyChainGraph.nodes.map((node) => {
            const isItem = node.column === 1
            const nodeColor = node.column === 0
              ? '#7a8ea8'
              : itemColors.get(node.label) || '#7a8ea8'
            const nodeOpacity = activeNodes.size === 0 || activeNodes.has(node.id) ? 1 : 0.12
            const label = isItem
              ? `${node.label}  ${formatCount(node.inbound)} dropped`
              : node.label
            const detail = node.column === 0
              ? `${formatCount(node.outbound)} items dropped`
              : `${formatCount(node.inbound)} dropped by monsters`
            return (
              <g
                key={node.id}
                className="supply-chain-node"
                opacity={nodeOpacity}
                tabIndex={0}
                role="group"
                aria-label={`${node.label}: ${detail}`}
                onFocus={() => {
                  setHoveredLink(null)
                  setHoveredNode(node.id)
                  setTooltip({ x: Math.min(node.x + 24, 700), y: node.y, title: node.label, detail })
                }}
                onBlur={() => {
                  setHoveredNode(null)
                  setTooltip(null)
                }}
                onMouseEnter={() => {
                  setHoveredLink(null)
                  setHoveredNode(node.id)
                }}
                onMouseMove={(event) => showTooltip(event, node.label, detail)}
                onMouseLeave={() => {
                  setHoveredNode(null)
                  setTooltip(null)
                }}
              >
                <rect x={node.x} y={node.y} width={14} height={node.height} rx={2} fill={nodeColor} />
                <text
                  x={node.column === 0 ? node.x - 6 : node.x + 20}
                  y={node.y + node.height / 2 + 4}
                  textAnchor={node.column === 0 ? 'end' : 'start'}
                >
                  {label}
                </text>
              </g>
            )
          })}
        </svg>
        {tooltip && (
          <div className="supply-chain-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
            <strong>{tooltip.title}</strong>
            <span>{tooltip.detail}</span>
          </div>
        )}
      </div>
      <p className="supply-chain-footnote">
        12–22 Oct 2026. Mining drops are not included, so some items may be supplied from other sources.
      </p>
    </section>
  )
}

function CraftingDependencyNetwork() {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const graphContainerRef = useRef<HTMLDivElement | null>(null)
  const [tooltip, setTooltip] = useState<null | { x: number; y: number; name: string; type: string; feeds: number; inputs: number }>(null)

  useEffect(() => {
    const svgEl = svgRef.current
    const container = graphContainerRef.current
    if (!svgEl || !container) return

    const nodes: CraftingNode[] = craftingDependencyNetwork.nodes.map(([id, type, out, inn]) => ({ id, type, out, inn }))
    const links: CraftingLink[] = craftingDependencyNetwork.links.map(([source, target, weight]) => ({ source, target, weight }))
    const initialBounds = container.getBoundingClientRect()
    let width = Math.max(initialBounds.width, 1)
    let height = Math.max(initialBounds.height, 1)
    const svg = d3.select(svgEl)
    svg.selectAll('*').remove()

    const defs = svg.append('defs')
    const marker = defs
      .append('marker')
      .attr('id', 'dependency-arrow')
      .attr('viewBox', '0 -4 8 8')
      .attr('refX', 14)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
    marker.append('path').attr('d', 'M0,-4L8,0L0,4').attr('fill', '#94a3b8')

    const linkForce = d3
      .forceLink<CraftingNode, CraftingLink>(links)
      .id((d) => d.id)
      .distance(Math.max(48, Math.min(85, height / 8)))
    const simulation = d3
      .forceSimulation<CraftingNode>(nodes)
      .force('link', linkForce)
      .force('charge', d3.forceManyBody<CraftingNode>().strength(-180))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide<CraftingNode>().radius((d) => 5 + Math.sqrt(d.out) * 2.2 + 8))

    const graphLinks = svg
      .append('g')
      .selectAll<SVGLineElement, CraftingLink>('line')
      .data(links)
      .join('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', (d) => Math.min(1 + d.weight * 0.4, 5))
      .attr('marker-end', 'url(#dependency-arrow)')

    const graphNodes = svg
      .append('g')
      .selectAll<SVGGElement, CraftingNode>('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer')

    graphNodes
      .append('circle')
      .attr('r', (d) => 5 + Math.sqrt(d.out) * 2.2)
      .attr('fill', (d) => craftingNodeColors[d.type])
      .attr('stroke', '#e2e8f0')
      .attr('stroke-width', 0.5)

    graphNodes
      .filter((d) => d.out >= 5 || d.inn >= 5)
      .append('text')
      .attr('dy', (d) => -(5 + Math.sqrt(d.out) * 2.2) - 3)
      .attr('text-anchor', 'middle')
      .attr('fill', '#0f172a')
      .style('font-size', '10px')
      .text((d) => d.id)

    const nodeDrag = d3
      .drag<SVGGElement, CraftingNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart()
        d.fx = d.x
        d.fy = d.y
      })
      .on('drag', (event, d) => {
        d.fx = event.x
        d.fy = event.y
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0)
        d.fx = null
        d.fy = null
      })

    graphNodes.call(nodeDrag)

    graphNodes
      .on('mousemove', (event: MouseEvent, d) => {
        const bounds = container.getBoundingClientRect()
        setTooltip({
          x: event.clientX - bounds.left + 12,
          y: event.clientY - bounds.top + 12,
          name: d.id,
          type: d.type,
          feeds: d.out,
          inputs: d.inn,
        })
      })
      .on('mouseleave', () => setTooltip(null))

    simulation.on('tick', () => {
      nodes.forEach((node) => {
        const radius = 5 + Math.sqrt(node.out) * 2.2 + 18
        node.x = Math.max(radius, Math.min(width - radius, node.x ?? width / 2))
        node.y = Math.max(radius, Math.min(height - radius, node.y ?? height / 2))
      })
      graphLinks
        .attr('x1', (d) => typeof d.source === 'string' ? 0 : d.source.x ?? 0)
        .attr('y1', (d) => typeof d.source === 'string' ? 0 : d.source.y ?? 0)
        .attr('x2', (d) => typeof d.target === 'string' ? 0 : d.target.x ?? 0)
        .attr('y2', (d) => typeof d.target === 'string' ? 0 : d.target.y ?? 0)

      graphNodes.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`)
    })

    const resizeObserver = new ResizeObserver(([entry]) => {
      const nextWidth = Math.max(entry.contentRect.width, 1)
      const nextHeight = Math.max(entry.contentRect.height, 1)
      if (nextWidth === width && nextHeight === height) return

      const scaleX = nextWidth / width
      const scaleY = nextHeight / height
      nodes.forEach((node) => {
        if (node.x !== undefined) node.x *= scaleX
        if (node.y !== undefined) node.y *= scaleY
        if (node.fx !== null && node.fx !== undefined) node.fx *= scaleX
        if (node.fy !== null && node.fy !== undefined) node.fy *= scaleY
      })
      width = nextWidth
      height = nextHeight
      svg.attr('viewBox', `0 0 ${width} ${height}`)
      simulation.force('center', d3.forceCenter(width / 2, height / 2))
      linkForce.distance(Math.max(48, Math.min(85, height / 8)))
      simulation.alpha(0.35).restart()
    })
    resizeObserver.observe(container)
    svg.attr('viewBox', `0 0 ${width} ${height}`)

    return () => {
      resizeObserver.disconnect()
      simulation.stop()
    }
  }, [])

  return (
    <section
      className="panel worlds-panel crafting-network-panel"
      style={{
        background: '#ffffff',
        padding: '18px 24px 16px',
        gridColumn: '1 / -1',
      }}
    >
      <div style={{ marginBottom: '6px' }}>
        <h2 style={{ margin: '0 0 4px 0', fontSize: '1.12rem', fontWeight: 700, color: '#1e293b' }}>
          Crafting dependency network
        </h2>
        <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
          Arrows point from ingredient to product. Hover a node to inspect dependencies.
        </p>
      </div>
      <div className="crafting-network-legend" aria-label="Node color categories">
        {(['material', 'block', 'equipment'] as const).map((type) => (
          <span key={type}>
            <i style={{ backgroundColor: craftingNodeColors[type] }} />
            {type[0].toUpperCase() + type.slice(1)}
          </span>
        ))}
      </div>
      <div ref={graphContainerRef} className="crafting-network-canvas">
        <svg ref={svgRef} width="100%" height="100%" />
        {tooltip && (
          <div
            style={{
              position: 'absolute',
              left: tooltip.x,
              top: tooltip.y,
              transform: 'translate(0, 0)',
              background: 'rgba(15, 23, 42, 0.94)',
              color: '#e2e8f0',
              border: '1px solid rgba(148, 163, 184, 0.4)',
              borderRadius: 8,
              padding: '8px 10px',
              fontSize: '12px',
              pointerEvents: 'none',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.2)',
              zIndex: 5,
            }}
          >
            <strong style={{ display: 'block', marginBottom: 2 }}>{tooltip.name}</strong>
            <span>{tooltip.type}</span>
            <br />
            <span>Feeds {tooltip.feeds} recipes · made from {tooltip.inputs} inputs</span>
          </div>
        )}
      </div>
    </section>
  )
}

const mostUsedIngredients: Record<string, Array<[string, number]>> = {
  all: [
    ['Redstone', 344], ['Lapis Lazuli', 340], ['Diamond', 85], ['Iron Ingot', 81],
    ['Guardian Alloy', 81], ['Stick', 70], ['Gold Ingot', 65], ['Netherite Ingot', 63],
    ['Coal', 56], ['Stone', 48], ['Planks Oak', 47], ['Charged Core', 32],
  ],
  crafting_table: [
    ['Guardian Alloy', 81], ['Stick', 69], ['Charged Core', 31], ['Bulb Clean White', 30],
    ['Plant Fiber', 29], ['Block Gold', 25], ['Iron Block', 25], ['Diamond Block', 25],
    ['Block Redstone', 25], ['Flint', 24], ['Amethyst Shard', 21], ['Glass', 19],
  ],
  anvil: [
    ['Diamond', 74], ['Iron Ingot', 68], ['Netherite Ingot', 52], ['Gold Ingot', 52],
    ['Stone', 40], ['Planks Oak', 40], ['Leather', 12], ['Sharp Living Resin Iron Axe', 1],
    ['Sharp Living Resin Diamond Axe', 1], ['Sharp Iron Sword Redstone Wrap', 1],
    ['Sharp Iron Sword Iron Wrap', 1], ['Sharp Iron Sword Gold Wrap', 1],
  ],
  enhancement_table: [
    ['Lapis Lazuli', 338], ['Redstone', 338], ['Sharp Living Resin Iron Axe', 1],
    ['Sharp Living Resin Diamond Axe', 1], ['Sharp Iron Sword Redstone Wrap', 1],
    ['Sharp Iron Sword Iron Wrap', 1], ['Sharp Iron Sword Gold Wrap', 1],
    ['Sharp Iron Sword Diamond Wrap', 1], ['Sharp Iron Sword', 1],
    ['Sharp Iron Shovel Redstone Wrap', 1], ['Sharp Iron Shovel Iron Wrap', 1],
    ['Sharp Netherite Axe', 1],
  ],
  synthesis_table: [
    ['Abyss Ichor Diamond Axe', 1], ['Abyss Ichor Iron Axe', 1],
    ['Charged Core Diamond Sword', 1], ['Charged Core Iron Sword', 1],
    ['Crag Heart Diamond Pickaxe', 1], ['Crag Heart Iron Pickaxe', 1],
    ['Deepforged Diamond Pickaxe', 1], ['Diamond Arm Armor', 1], ['Diamond Axe', 1],
    ['Diamond Axe Diamond Wrap', 1], ['Diamond Axe Gold Wrap', 1], ['Diamond Axe Iron Wrap', 1],
  ],
  furnace: [
    ['Coal', 49], ['Log Oak', 3], ['Basalt', 2], ['Block Purpur', 2], ['Block Quartz', 2],
    ['Clay', 2], ['Bricks Nether', 2], ['Clay Ball', 2], ['Cobblestone', 2],
    ['Deepslate Bricks', 2], ['Deepslate Tiles', 2], ['Dirt', 2],
  ],
  brewing_stand: [
    ['Plant Short Grass', 5], ['Verdant Extract', 2], ['Abyss Ichor', 1],
    ['Charged Core', 1], ['Hydrangea', 1], ['Monster Essence', 1], ['Plant Allium', 1],
    ['Iris', 1], ['Living Resin', 1], ['Plant Bush', 1], ['Plant Cactus Flower', 1],
    ['Plant Closed Eyeblossom', 1],
  ],
}

const ingredientStationOptions = [
  ['all', 'All stations'],
  ['crafting_table', 'Crafting table'],
  ['anvil', 'Anvil'],
  ['enhancement_table', 'Enhancement table'],
  ['synthesis_table', 'Synthesis table'],
  ['furnace', 'Furnace'],
  ['brewing_stand', 'Brewing stand'],
]

function App() {
  const [selectedCraftingStation, setSelectedCraftingStation] = useState<CraftingStation>('all')
  const [selectedCraftingLevel, setSelectedCraftingLevel] = useState<CraftingLevel>('all')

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
    loadCsv(monsterDeathUrl, setMonsterData)
    loadCsv(itemRarityUrl, setRarityData)
    loadCsv(activityKpisUrl, setActivityData)
  }, [])

  // Framework 01: Exact configuration from Aqilah's 01_recipes_by_station_level.html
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
  const visibleStationSeries = selectedCraftingLevel === 'all'
    ? stationStackedSeries
    : [stationStackedSeries[selectedCraftingLevel - 1]]
  const ingredientEntries = mostUsedIngredients[selectedCraftingStation]

  // Framework 02: Monster mortality bubble chart (02_monster_death_bubbles.csv)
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

  // Framework 02: Item rarity distribution (03_item_rarity_reported.csv)
  const rarityLabels =
    rarityData.length > 0
      ? rarityData.map((r) => String(Object.values(r)[0]))
      : ['Normal', 'Rare', 'Uncommon', 'Unique', 'Legendary']
  const rarityValues =
    rarityData.length > 0
      ? rarityData.map((r) => parseNum(Object.values(r)[1]))
      : [53.3, 17.3, 11.5, 10.8, 7.1]

  // Framework 03: Cumulative activity events (02_reported_activity_kpis.csv)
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
          <span className="sidebar-label">Crafting filters</span>
          <CraftingDesignFilters
            selectedStation={selectedCraftingStation}
            onStationChange={setSelectedCraftingStation}
            selectedLevel={selectedCraftingLevel}
            onLevelChange={setSelectedCraftingLevel}
          />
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
            <span>분석</span><i>/</i><strong>AKKADIA 플레이어 인사이트</strong>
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

          <CraftingDesignOverview
            selectedStation={selectedCraftingStation}
            onStationChange={setSelectedCraftingStation}
            selectedLevel={selectedCraftingLevel}
          />

          <div className="dashboard-grid bottom-grid">
            <section
              className="panel worlds-panel"
              style={{
                background: '#ffffff',
                padding: '18px 24px 16px',
              }}
            >
              <div style={{ marginBottom: '6px' }}>
                <h2
                  style={{
                    margin: '0 0 4px 0',
                    fontSize: '1.12rem',
                    fontWeight: 700,
                    color: '#1e293b',
                  }}
                >
                  Recipes by station and facility level
                </h2>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                  {selectedCraftingLevel === 'all' ? 'Showing all facility levels.' : `Showing level ${selectedCraftingLevel} only.`}
                </p>
              </div>
              <div style={{ height: '275px' }}>
                <Bar
                  data={{
                    labels: stationLabels,
                    datasets: visibleStationSeries.map((s) => ({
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
                          padding: 12,
                          font: { size: 11 },
                        },
                      },
                    },
                  }}
                />
              </div>
            </section>
            <section
              className="panel worlds-panel ingredients-panel"
              style={{
                background: '#ffffff',
                padding: '18px 24px 16px',
              }}
            >
              <div className="ingredients-heading">
                <div>
                  <h2>Most-used ingredients</h2>
                  <p>
                    Number of distinct recipes using each item (
                    {ingredientStationOptions.find(([value]) => value === selectedCraftingStation)?.[1]}
                    ).
                  </p>
                </div>
              </div>
              <div className="ingredients-chart">
                <Bar
                  data={{
                    labels: ingredientEntries.map(([name]) => name),
                    datasets: [
                      {
                        label: 'Distinct recipes',
                        data: ingredientEntries.map(([, count]) => count),
                        backgroundColor: '#3b6ea8',
                        borderRadius: 4,
                      },
                    ],
                  }}
                  options={{
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      x: { beginAtZero: true, ticks: { precision: 0 } },
                      y: { ticks: { autoSkip: false } },
                    },
                    plugins: { legend: { display: false } },
                  }}
                />
              </div>
            </section>
          </div>

          <div className="dashboard-grid bottom-grid">
            <IngredientSupplyChain />
            <CraftingDependencyNetwork />
          </div>

          {/* 2. FRAMEWORK 02: Combat Efficiency Bubble Plot, Item Rarity Doughnut & Verified Summary */}
          <div className="dashboard-grid primary-grid">
            <section className="panel behavior-panel">
              <div className="panel-toolbar">
                <PanelHeading
                  title="Framework 02: 전투 효율 & 몬스터 사망 원인 (Bubble Plot) · 아이템 희귀도 (%)"
                  meta="타격 4,352회 · 사망 141회 (상위 2종 = 70.2%)"
                />
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.35fr 1fr',
                  gap: '16px',
                  padding: '16px 24px',
                  height: '320px',
                  alignItems: 'center',
                }}
              >
                <div style={{ height: '100%' }}>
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
                            maxRotation: 0,
                            minRotation: 0,
                            callback: (val: string | number) =>
                              bubblePoints.find((p) => p.x === Number(val))?.label || '',
                          },
                        },
                        y: { beginAtZero: true, max: 90, ticks: { color: '#334155' } },
                      },
                      plugins: {
                        legend: { labels: { color: '#1e293b', font: { weight: 'bold', size: 11 } } },
                      },
                    }}
                  />
                </div>
                <div style={{ height: '240px', borderLeft: '1px solid #e2e8f0', paddingLeft: '16px' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1e293b', marginBottom: '8px' }}>
                    Framework 02: 아이템 희귀도 비율 (%)
                  </div>
                  <div style={{ height: '200px' }}>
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
                            labels: { color: '#1e293b', font: { weight: 'bold', size: 11 } },
                          },
                        },
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="axis-caption">
                <span>cragling_weak: 68회 (48.2%) · rift_stalker_weak: 31회 (22.0%)</span>
                <span>버블 크기 = 전체 사망 중 차지하는 비율(%) · 우측 = 아이템 희귀도 분포</span>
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
                  <div key={m.label}>
                    <span>{m.label}</span>
                    <strong>{m.value}</strong>
                  </div>
                ))}
              </div>
              <div className="favorite-world">
                <span>측정 상태 안내</span>
                <strong style={{ fontSize: '0.8rem', color: '#10b981' }}>시간 정렬(Time-aligned) 로그 없음</strong>
              </div>
              <div className="world-distribution">
                <div className="distribution-heading">
                  <strong>아이템 희귀도 분포 (Reported)</strong>
                  <span>100%</span>
                </div>
                <div className="distribution-track" />
                <div className="distribution-legend">
                  {dashboardData.rarityList.map((item, index) => (
                    <span key={item.name}>
                      <i className={`world-dot world-${index}`} />
                      {item.name}
                      <b>{item.pct}</b>
                    </span>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          {/* 3. FRAMEWORK 03: System & Activity KPI Cards + Horizontal Bar + Dual-Axis Placeholder */}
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
                  party_changed 4,821회)만 포함하고 있습니다. 타임스탬프가 포함된 원본 시계열 로그가 제공되면 이중 축
                  선형 차트가 활성화됩니다.
                </p>
              </div>
              <div className="daily-footer">
                원본 시계열 데이터 미제공 — 임의의 가상 곡선을 생성하지 않음 (Designer Brief 준수)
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