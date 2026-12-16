import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConnectionsPanel } from './components/ConnectionsPanel';
import { DecisionRail } from './components/DecisionRail';
import { DesignedUsedPanel } from './components/DesignedUsedPanel';
import { FindingsStrip } from './components/FindingsStrip';
import { SidebarStats } from './components/SidebarStats';
import { InsightPanels } from './components/InsightPanels';
import { EquipmentPanels } from './components/EquipmentPanel';
import { FilterBar } from './components/FilterBar';
import { Glossary } from './components/Glossary';
import { Tour } from './components/Tour';
import { IngredientPanel } from './components/IngredientPanel';
import { decodeHash, encodeHash } from './lib/urlState';
import { computeDecisions } from './lib/decisions';
import { buildIndexes, loadDataset, scopeDataset } from './lib/dataset';
import { MaintContext } from './maintContext';
import type { Dataset, Indexes, UiState } from './types';

const initialUi: UiState = {
  facility: -1,
  level: 0,
  item: null,
  networkLimit: 8,
  craftLog: null,
  measure: 'recipes',
  view: 'item',
  showUnused: false,
  maint: true,
};

/** Briefly outlines a panel and scrolls to it, so a card in the rail points at its evidence. */
function focusPanel(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('flash');
    window.setTimeout(() => el.classList.remove('flash'), 1300);
    el.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  });
}

export function App() {
  const [data, setData] = useState<{ ds: Dataset; ix: Indexes } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ui, setUi] = useState<UiState>(initialUi);
  const [page, setPage] = useState<'dash' | 'review'>('dash');
  const [ready, setReady] = useState(false);
  const patch = useCallback((p: Partial<UiState>) => setUi((s) => ({ ...s, ...p })), []);
  const [tour, setTour] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    loadDataset()
      .then((ds) => {
        setData({ ds, ix: buildIndexes(ds) });
        setUi((s) => ({ ...s, ...decodeHash(window.location.hash, { facilities: ds.facilities.length, items: ds.items.length }) }));
        setReady(true);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => {
    if (!ready) return;
    const h = encodeHash(ui);
    if (h !== window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${h}`);
  }, [ready, ui.facility, ui.level, ui.item, ui.maint]);
  /** first visit only, and never on a shared link */
  useEffect(() => {
    if (!ready || window.location.hash.length > 1) return;
    try {
      if (!window.localStorage.getItem('akkadia-tour-seen')) setTour(true);
    } catch {
      /* storage can be blocked: skip the automatic tour */
    }
  }, [ready]);
  const closeTour = () => {
    setTour(false);
    try {
      window.localStorage.setItem('akkadia-tour-seen', '1');
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  /** what every panel reads: repair and enhance recipes are left out unless the user includes them */
  const view = useMemo(() => {
    if (!data) return null;
    const ds = scopeDataset(data.ds, ui.maint);
    return { ds, ix: ui.maint ? data.ix : buildIndexes(ds) };
  }, [data, ui.maint]);
  const decisions = useMemo(
    () => (view ? computeDecisions(view.ds, view.ix, { facility: ui.facility, level: ui.level, item: ui.item }) : null),
    [view, ui.facility, ui.level, ui.item],
  );

  if (error) {
    return (
      <div className="w">
        <div className="card">
          <h2>Data could not be loaded</h2>
          <p className="sub">{error}. Check that public/data/akkadia.json exists (run “npm run data” to rebuild it).</p>
        </div>
      </div>
    );
  }
  if (!data || !view || !decisions) {
    return (
      <div className="w">
        <div className="sub">Loading recipes…</div>
      </div>
    );
  }
  const { ds, ix } = view;
  const hiddenMaint = ds.all.length - ds.recipes.length;

  const goDash = (panelId: string) => {
    setPage('dash');
    focusPanel(panelId);
  };

  return (
    <MaintContext.Provider value={(maint) => patch({ maint })}>
    <div className="app">
      <aside className="side">
        <div>
          <h1>
            AKKADIA
            <span style={{ display: 'block', fontSize: 'var(--t-cap)', fontWeight: 400, color: 'var(--muted, #5b6472)', marginTop: 2 }}>— Crafting Growth Explorer</span>
          </h1>
          <div className="sub">
            {ds.recipes.length.toLocaleString()} recipes · {ds.items.length.toLocaleString()} items · {ix.edges.toLocaleString()} links
            {hiddenMaint > 0 && <span style={{ display: 'block' }}>+ {hiddenMaint.toLocaleString()} repair/enhance recipes removed</span>}
          </div>
        </div>
        <nav className="pages" aria-label="Pages">
          <button type="button" aria-current={page === 'dash' ? 'page' : undefined} onClick={() => setPage('dash')}>
            <b>Explore</b>
            <span>7 graphs</span>
          </button>
          <button type="button" aria-current={page === 'review' ? 'page' : undefined} onClick={() => setPage('review')}>
            <b>Insights</b>
            <span>what to check next</span>
          </button>
        </nav>
        <SidebarStats ds={ds} ix={ix} ui={ui} />
        <FilterBar
          ds={ds}
          ui={ui}
          onFacility={(facility) => patch({ facility })}
          onLevel={(level) => patch({ level })}
          onPickItem={(item) => patch({ item })}
          onReset={() => patch({ facility: -1, level: 0, item: null, showUnused: false })}
          onMaint={(maint) => patch({ maint })}
        />
        <Glossary onTour={() => setTour(true)} />
      </aside>

      {page === 'dash' ? (
        <main className={`dash${ui.item !== null ? ' sel' : ''}`}>
          <DesignedUsedPanel
            ds={ds}
            ix={ix}
            ui={ui}
            onCell={(facility, level) =>
              setUi((s) => (s.facility === facility && s.level === level ? { ...s, facility: -1, level: 0 } : { ...s, facility, level }))
            }
            onCraftLog={(craftLog) => patch({ craftLog })}
            onItem={(item) => patch({ item })}
          />
          <IngredientPanel
            ds={ds}
            ui={ui}
            onMeasure={(measure) => patch({ measure })}
            onItem={(item) => patch({ item })}
            onShowUnused={(showUnused) => patch({ showUnused })}
          />
          <ConnectionsPanel
            ds={ds}
            ui={ui}
            onLimit={(networkLimit) => patch({ networkLimit })}
            onItem={(item) => patch({ item })}
          />
          <EquipmentPanels ds={ds} ui={ui} onItem={(item) => patch({ item })} onShowAll={() => patch({ facility: -1, level: 0 })} />
          <InsightPanels
            ds={ds}
            ui={ui}
            onItem={(item) => patch({ item })}
            onCell={(facility, level) =>
              setUi((s) => (s.facility === facility && s.level === level ? { ...s, facility: -1, level: 0 } : { ...s, facility, level }))
            }
          />
        </main>
      ) : (
        <main className="review">
          <FindingsStrip ds={ds} ix={ix} ui={ui} />
          <DecisionRail
            ds={ds}
            scope={
              [ui.facility >= 0 ? ds.facilities[ui.facility].name : null, ui.level ? `L${ui.level}` : null, ui.item !== null ? ds.items[ui.item].en : null]
                .filter(Boolean)
                .join(' · ') || 'all recipes'
            }
            decisions={decisions}
            onFacility={(facility) => {
              patch({ facility, level: 0 });
              goDash('pA');
            }}
            onItem={(item, panelId) => {
              patch({ item, view: 'item' });
              goDash(panelId);
            }}
            onUnused={() => {
              patch({ showUnused: true });
              goDash('pB');
            }}
          />
        </main>
      )}
      {tour && <Tour onClose={closeTour} />}
      {page === 'dash' && !scrolled && !tour && (
        <button type="button" className="scrollcue" onClick={() => window.scrollBy({ top: 500, behavior: 'smooth' })}>
          ↓ Crafting tree
        </button>
      )}
    </div>
    </MaintContext.Provider>
  );
}
