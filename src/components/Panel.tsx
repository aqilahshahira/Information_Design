import { useState, type ReactNode } from 'react';

interface PanelProps {
  id: string;
  /** which key question(s) the panel answers, e.g. "Q2 · Q3" */
  tag?: string;
  title: string;
  /** one-line reason this view was chosen */
  why: string;
  children: ReactNode;
}

export function Panel({ id, tag, title, why, children }: PanelProps) {
  const [open, setOpen] = useState(false);
  return (
    <section id={id} className="card">
      <div className="ph">
        {tag && <span className="qb">{tag}</span>}
        <h2 title={why}>{title}</h2>
        <button
          type="button"
          className="info"
          aria-expanded={open}
          aria-label={`How to read: ${title}`}
          onClick={() => setOpen((o) => !o)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        >
          i
        </button>
        {open && (
          <div className="pop" role="note">
            <b>How to read this</b>
            {why}
          </div>
        )}
      </div>
      <div className="why" title={why}>{why}</div>
      {children}
    </section>
  );
}

export function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="card kpi" style={{ padding: 10 }}>
      <span className="sub">{label}</span>
      <b style={{ fontSize: 'var(--t-title)' }}>{value}</b>
    </div>
  );
}
