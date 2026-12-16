import { PALETTE } from '../../constants';
import { USAGE_BOX } from '../../lib/path';
import type { Dataset } from '../../types';

interface Props {
  ds: Dataset;
  layout: ReturnType<typeof import('../../lib/path').layoutUsage>;
  label: string;
  onInspect: (item: number) => void;
  /** open or close a folded branch */
  onToggle: (item: number) => void;
  fit?: boolean;
}

/** drawn 20% smaller than its natural size */
const SCALE = 0.8;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Root = the selected ingredient; to the right, everything built from it; equipment boxes can be pressed. */
export function UsageTreeSvg({ ds, layout, label, onInspect, onToggle, fit }: Props) {
  const { nodeW, nodeH } = USAGE_BOX;
  return (
    <svg width={fit ? '100%' : (layout.width + 8) * SCALE} height={fit ? '100%' : (layout.height + 8) * SCALE} preserveAspectRatio="xMinYMid meet" viewBox={`-4 -4 ${layout.width + 8} ${layout.height + 8}`} role="img" aria-label={label} style={{ display: 'block' }}>
      {layout.links.map((l, i) => {
        const x1 = l.from.x + nodeW;
        const y1 = l.from.y + nodeH / 2;
        const x2 = l.to.x;
        const y2 = l.to.y + nodeH / 2;
        const xm = (x1 + x2) / 2;
        return <path key={i} d={`M${x1},${y1} C${xm},${y1} ${xm},${y2} ${x2},${y2}`} fill="none" stroke="var(--bar)" strokeOpacity={0.55} strokeWidth={1.2} />;
      })}
      {layout.nodes.map(({ node, x, y }) => {
        const item = ds.items[node.item];
        const isRoot = node.depth === 0;
        const eq = node.equipment && !isRoot;
        const rec = ds.bestRecipe.get(node.item);
        const color = eq ? 'var(--acc)' : rec !== undefined ? PALETTE[ds.all[rec].facility % PALETTE.length] : 'var(--bar)';
        const steps = ds.depth.get(node.item)?.[0];
        const folded = (node.hidden ?? 0) > 0;
        const interactive = eq || folded;
        const act = () => (eq ? onInspect(node.item) : onToggle(node.item));
        return (
          <g
            key={node.item}
            transform={`translate(${x} ${y})`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? (eq ? `${item.en}: open its dependency tree` : `${item.en}: show the ${node.hidden} equipment below`) : undefined}
            style={{ cursor: interactive ? 'pointer' : 'default' }}
            onClick={interactive ? act : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      act();
                    }
                  }
                : undefined
            }
          >
            <title>{`${item.en}${eq ? ` · ${steps} steps · press to see its tree` : node.count ? ` · leads to ${node.count} equipment` : ''}`}</title>
            <rect width={nodeW} height={nodeH} rx={6} fill={eq ? 'var(--accbg)' : 'var(--card)'} stroke={isRoot ? 'var(--blue)' : folded ? 'var(--acc)' : 'var(--line)'} strokeDasharray={folded ? '4 3' : undefined} strokeWidth={isRoot ? 2.5 : 1} />
            <rect width={4} height={nodeH} rx={2} fill={color} />
            {item.icon && <image href={item.icon} x={9} y={(nodeH - 18) / 2} width={18} height={18} />}
            <text x={32} y={18} style={{ stroke: 'none', fontWeight: eq || isRoot ? 600 : 400, fontSize: 'var(--t-body)' }}>
              {clip(item.en, 20)}
            </text>
            {(eq || node.count > 0 || folded) && (
              <text x={nodeW - 6} y={18} textAnchor="end" style={{ stroke: 'none', fill: 'var(--sub)', fontSize: 'var(--t-cap)' }}>
                {eq ? `${steps} st` : folded ? `▸ ${node.hidden} eq` : `${node.count} eq`}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
