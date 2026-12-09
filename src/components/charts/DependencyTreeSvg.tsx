import { useState } from 'react';
import { PALETTE } from '../../constants';
import { TREE_BOX, type PathNode, type TreeLayout } from '../../lib/path';
import type { Dataset } from '../../types';

interface Props {
  ds: Dataset;
  layout: TreeLayout;
  label: string;
  selected: number | null;
  /** facility/level filter: nodes that match it, and nodes kept visible around them (null = no filter) */
  filter?: { matched: Set<PathNode>; keep: Set<PathNode> } | null;
  onSelect: (item: number) => void;
  /** scale the whole tree to fit its container instead of scrolling */
  fit?: boolean;
}

const PAD = 6;
/** drawn 20% smaller than its natural size */
const SCALE = 0.8;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Left-to-right dependency tree: finished item on the left, starting materials on the right. */
export function DependencyTreeSvg({ ds, layout, label, selected, filter, onSelect, fit }: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const { nodeW, nodeH } = TREE_BOX;
  // Reserve room below single-row "Longest chain" view so the floating tooltip never clips
  const extraBottom = fit ? 48 : 0;

  const hoveredEntry = hoveredIdx !== null ? layout.nodes[hoveredIdx] : null;
  const tooltip = hoveredEntry
    ? (() => {
        const { node, x, y, folded } = hoveredEntry;
        const item = ds.items[node.item];
        const fullSub =
          node.facility !== undefined
            ? `${ds.facilities[node.facility].name} L${node.level}${folded ? ` · +${folded} inputs` : ''}${node.critical ? ' · Longest chain' : ''}`
            : node.start === 'base'
              ? 'Base item (reverse recipes only)'
              : node.start === 'cut'
                ? 'Not expanded'
                : 'Raw material';
        const titleText = `${item.en} (×${node.qty})`;
        const boxW = Math.max(180, Math.min(340, Math.max(titleText.length, fullSub.length) * 7.1 + 24));
        const boxH = 42;
        const tx = Math.max(0, Math.min(layout.width - boxW, x + nodeW / 2 - boxW / 2));
        const ty = !fit && y > boxH + 10 ? y - boxH - 6 : y + nodeH + 6;
        return { titleText, fullSub, boxW, boxH, tx, ty };
      })()
    : null;

  return (
    <svg
      width={fit ? '100%' : (layout.width + PAD * 2) * SCALE}
      height={fit ? '100%' : (layout.height + PAD * 2) * SCALE}
      preserveAspectRatio="xMinYMid meet"
      viewBox={`${-PAD} ${-PAD} ${layout.width + PAD * 2} ${layout.height + PAD * 2 + extraBottom}`}
      role="img"
      aria-label={label}
      style={{ display: 'block', overflow: 'visible' }}
    >
      {layout.links.map((l, i) => {
        const x1 = l.from.x + nodeW;
        const y1 = l.from.y + nodeH / 2;
        const x2 = l.to.x;
        const y2 = l.to.y + nodeH / 2;
        const xm = (x1 + x2) / 2;
        return (
          <path
            key={i}
            d={`M${x1},${y1} C${xm},${y1} ${xm},${y2} ${x2},${y2}`}
            fill="none"
            stroke={l.hit ? 'var(--blue)' : l.critical ? 'var(--acc)' : 'var(--bar)'}
            strokeOpacity={filter && !(filter.keep.has(l.from.node) && filter.keep.has(l.to.node)) ? 0.15 : l.hit || l.critical ? 1 : 0.55}
            strokeWidth={l.hit ? 3.5 : l.critical ? 2.4 : 1.3}
          />
        );
      })}
      {layout.nodes.map(({ node, x, y, folded, hit }, i) => {
        const isHovered = hoveredIdx === i;
        const item = ds.items[node.item];
        const color = node.facility === undefined ? 'var(--bar)' : PALETTE[node.facility % PALETTE.length];
        const sub =
          node.facility !== undefined
            ? `${ds.facilities[node.facility].name} L${node.level}${folded ? ` · +${folded} inputs` : ''}`
            : node.start === 'base'
              ? 'base item (reverse recipes only)'
              : node.start === 'cut'
                ? 'not expanded'
                : 'raw material';
        // Adjust title clip length based on ×qty width so they never collide
        const maxTitleChars = node.qty >= 100 ? 11 : node.qty >= 10 ? 12 : 13;

        return (
          <g
            key={i}
            transform={`translate(${x} ${y})`}
            opacity={filter && !filter.keep.has(node) ? 0.3 : 1}
            role="button"
            tabIndex={0}
            aria-label={`${item.en}: select to link all panels`}
            aria-pressed={node.item === selected}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(node.item)}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
            onFocus={() => setHoveredIdx(i)}
            onBlur={() => setHoveredIdx(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(node.item);
              }
            }}
          >
            <title>{`${item.en} ×${node.qty} · ${sub}${node.critical ? ' · on the longest chain' : ''}`}</title>
            <rect
              width={nodeW}
              height={nodeH}
              rx={7}
              fill="var(--card)"
              stroke={
                isHovered
                  ? 'var(--blue)'
                  : filter?.matched.has(node)
                    ? 'var(--org-c)'
                    : node.item === selected || hit
                      ? 'var(--blue)'
                      : node.critical
                        ? 'var(--acc)'
                        : 'var(--line-strong)'
              }
              strokeWidth={node.item === selected ? 3.5 : isHovered || filter?.matched.has(node) ? 2.5 : hit ? 2.2 : node.critical ? 1.8 : 1.1}
              strokeDasharray={node.start ? '4 3' : undefined}
              strokeOpacity={1}
            />
            <rect width={5} height={nodeH} rx={2} fill={color} />
            {node.item === selected && (
              <rect
                x={-3}
                y={-3}
                width={nodeW + 6}
                height={nodeH + 6}
                rx={9}
                fill="none"
                stroke="var(--blue)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}
            {item.icon && <image href={item.icon} x={12} y={(nodeH - 26) / 2} width={26} height={26} />}
            <text x={44} y={17} style={{ stroke: 'none', fill: 'var(--ink)', fontWeight: 700, fontSize: 12.5 }}>
              {clip(item.en, maxTitleChars)}
            </text>
            <text x={44} y={32} style={{ stroke: 'none', fill: 'var(--sub)', fontSize: 10.5 }}>
              {clip(sub, 19)}
            </text>
            <text x={nodeW - 8} y={17} textAnchor="end" style={{ stroke: 'none', fill: 'var(--sub)', fontWeight: 600, fontSize: 11.5 }}>
              ×{node.qty}
            </text>
          </g>
        );
      })}

      {/* Floating Tooltip for Full Item Name & Station Details */}
      {tooltip && (
        <g transform={`translate(${tooltip.tx} ${tooltip.ty})`} style={{ pointerEvents: 'none' }}>
          <rect
            width={tooltip.boxW}
            height={tooltip.boxH}
            rx={7}
            fill="var(--sel)"
            stroke="var(--line-strong)"
            strokeWidth={1}
          />
          <text x={11} y={17} style={{ stroke: 'none', fill: 'var(--selink)', fontWeight: 700, fontSize: 12 }}>
            {tooltip.titleText}
          </text>
          <text x={11} y={33} style={{ stroke: 'none', fill: 'var(--selink)', opacity: 0.85, fontSize: 10.5 }}>
            {tooltip.fullSub}
          </text>
        </g>
      )}
    </svg>
  );
}