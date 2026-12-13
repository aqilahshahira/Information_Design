import { useEffect, useMemo, useRef, useState } from 'react';
import { NETWORK_LIMITS } from '../constants';
import { buildNetwork } from '../lib/network';
import { filterRecipes, ingredientCounts, topN } from '../lib/select';
import type { Dataset, UiState } from '../types';
import { NetworkSvg } from './charts/NetworkSvg';
import { Panel } from './Panel';
import { Unavailable } from './Unavailable';
import { availability } from '../lib/availability';

interface Props {
  ds: Dataset;
  ui: UiState;
  onLimit: (n: number) => void;
  onItem: (item: number) => void;
}

/** Q2 · Q3: how ingredients connect, one item in detail. */
export function ConnectionsPanel({ ds, ui, onLimit, onItem }: Props) {
  const recipes = useMemo(() => filterRecipes(ds.recipes, ui), [ds, ui.facility, ui.level]);
  const fallback = useMemo(() => topN(ingredientCounts(recipes), 1)[0]?.[0] ?? null, [recipes]);
  const target = ui.item ?? fallback;
  const [withMaint, setWithMaint] = useState(false);
  const onlyMaint = useMemo(() => target !== null && !withMaint && (() => { const a = buildNetwork(target, recipes, true); return a.inflow.length + a.outflow.length > 0; })(), [target, recipes, withMaint]);
  const where = [ui.facility >= 0 ? ds.facilities[ui.facility].name : '', ui.level ? `L${ui.level}` : ''].filter(Boolean).join(' ');
  const net = useMemo(() => (target === null ? null : buildNetwork(target, recipes, withMaint)), [target, recipes, withMaint]);
  const [z, setZ] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const clamp = (v: number) => Math.min(4, Math.max(0.5, v));
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZ((v) => clamp(v * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [net]);
  const reset = () => {
    setZ(1);
    setPan({ x: 0, y: 0 });
  };
  const hidden = net ? [Math.max(0, net.inflow.length - ui.networkLimit), Math.max(0, net.outflow.length - ui.networkLimit)] : [0, 0];

  return (
    <Panel
      id="pC"
      title={target !== null ? `What does ${ds.items[target].en} link to?` : 'What links to the selected item?'}
      why="Direct neighbours of one item: what it is made from (left) and what it is used to make (right). The tree below shows the full chain. Repair and enhance recipes are hidden by default because they return the same item."
    >
      {net ? (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '2px 0 4px' }}>
            <span />
            <span className="zoom" style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
              <button type="button" aria-label="Zoom out" onClick={() => setZ((v) => clamp(v / 1.25))}>−</button>
              <button type="button" aria-label="Reset zoom" onClick={reset}>{Math.round(z * 100)}%</button>
              <button type="button" aria-label="Zoom in" onClick={() => setZ((v) => clamp(v * 1.25))}>+</button>
            </span>
            <label className="sub" htmlFor="network-limit">
              Items shown
            </label>
            <select id="network-limit" style={{ width: 'auto' }} value={ui.networkLimit} onChange={(e) => onLimit(Number(e.target.value))}>
              {NETWORK_LIMITS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
          <div
            className="fit netzoom"
            ref={box}
            style={{ cursor: z !== 1 || pan.x || pan.y ? 'grab' : undefined, touchAction: 'none' }}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || e.buttons !== 1) return;
              const dx = e.clientX - d.x;
              const dy = e.clientY - d.y;
              if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
              if (d.moved) setPan({ x: d.px + dx, y: d.py + dy });
            }}
            onPointerUp={() => {
              setTimeout(() => (drag.current = null), 0);
            }}
            onClickCapture={(e) => {
              if (drag.current?.moved) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
          >
            <div style={{ width: '100%', height: '100%', transform: `translate(${pan.x}px, ${pan.y}px) scale(${z})`, transformOrigin: 'center center' }}>
              {net.inflow.length + net.outflow.length === 0 ? (
                <>
                  <Unavailable ds={ds} ui={ui} />
                  {!availability(ds, ui)?.missing && target !== null && (
                    <div className="empty warn" role="status">
                      {where ? <>At <b>{where}</b>, </> : ''}<b>{ds.items[target].en}</b>{onlyMaint ? ' only has repair and enhance recipes, which give back the same item, so it has no crafting links. ' : ' is not linked to any recipe. '}
                      {onlyMaint && (
                        <button type="button" className="chip" onClick={() => setWithMaint(true)}>
                          Show them
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <NetworkSvg ds={ds} net={net} limit={ui.networkLimit} onSelect={onItem} />
              )}
            </div>
          </div>
          <div className="sub nets">
            Number = linking recipes{hidden[0] + hidden[1] > 0 && ` · ${hidden[0] + hidden[1]} hidden`}
          </div>
          <label className="sub nets" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={withMaint} onChange={(e) => setWithMaint(e.target.checked)} /> Include repair & enhance
          </label>
        </>
      ) : (
        <div className="sub">No recipes match.</div>
      )}
    </Panel>
  );
}
