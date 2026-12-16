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

const PAD = 4;
/** drawn 20% smaller than its natural size */
const SCALE = 0.8;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Left-to-right dependency tree: finished item on the left, starting materials on the right. */
export function DependencyTreeSvg({ ds, layout, label, selected, filter, onSelect, fit }: Props) {
  const { nodeW, nodeH } = TREE_BOX;
  return (
    <svg
      width={fit ? '100%' : (layout.width + PAD * 2) * SCALE}
      height={fit ? '100%' : (layout.height + PAD * 2) * SCALE}
      preserveAspectRatio="xMinYMid meet"
      viewBox={`${-PAD} ${-PAD} ${layout.width + PAD * 2} ${layout.height + PAD * 2}`}
      role="img"
      aria-label={label}
      style={{ display: 'block', maxWidth: fit ? (layout.width + PAD * 2) * SCALE * 1.4 : undefined }}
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
            strokeOpacity={filter && !(filter.keep.has(l.from.node) && filter.keep.has(l.to.node)) ? 0.15 : l.hit || l.critical ? 1 : 0.6}
            strokeWidth={l.hit ? 3.5 : l.critical ? 2.5 : 1.2}
          />
        );
      })}
      {layout.nodes.map(({ node, x, y, folded, hit }, i) => {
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
              rx={6}
              fill="var(--card)"
              stroke={filter?.matched.has(node) ? 'var(--org-c)' : node.item === selected || hit ? 'var(--blue)' : node.critical ? 'var(--acc)' : 'var(--line)'}
              strokeWidth={node.item === selected ? 4 : filter?.matched.has(node) ? 3 : hit ? 2.5 : node.critical ? 2 : 1}
              strokeDasharray={node.start ? '4 3' : undefined}
              strokeOpacity={1}
            />
            <rect width={5} height={nodeH} rx={2} fill={color} />
            {node.item === selected && <rect x={-3} y={-3} width={nodeW + 6} height={nodeH + 6} rx={8} fill="none" stroke="var(--blue)" strokeWidth={1.5} strokeDasharray="4 3" />}
            {item.icon && <image href={item.icon} x={12} y={(nodeH - 26) / 2} width={26} height={26} />}
            <text x={44} y={16} style={{ stroke: 'none', fontWeight: 700, fontSize: 'var(--t-body)' }}>
              {clip(item.en, 14)}
            </text>
            <text x={44} y={31} style={{ stroke: 'none', fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
              {clip(sub, 19)}
            </text>
            <text x={nodeW - 8} y={17} textAnchor="end" style={{ stroke: 'none', fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
              ×{node.qty}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
