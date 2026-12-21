import React, { useMemo, useRef, useState, useEffect } from 'react';

const ROW_HEIGHT = 42;

function cellText(col, row, lang) {
  const value = col.type === 'ref' ? (row[`${col.key}__label`] || row[col.key]) : row[col.key];
  if (col.type === 'boolean') return value ? (lang === 'ar' ? 'نعم' : 'Yes') : (lang === 'ar' ? 'لا' : 'No');
  if (col.type === 'select') {
    const option = (col.options || []).find((o) => o.value === value);
    return option ? (option.label[lang] || option.label.en) : value || '';
  }
  if (col.type === 'money') return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (value === null || value === undefined) return '';
  return String(value);
}

const PILL_TONES = {
  green: ['paid', 'done', 'active', 'delivered'],
  amber: ['partial', 'booked', 'pending', 'in_progress'],
  red: ['unpaid', 'cancelled', 'no_show', 'failed'],
};

function statusPill(col, row, lang) {
  if (col.type !== 'select') return null;
  const value = row[col.key];
  const cls = Object.keys(PILL_TONES).find((tone) => PILL_TONES[tone].includes(value)) || 'gray';
  return <span className={`pill ${cls}`}>{cellText(col, row, lang)}</span>;
}

/**
 * Windowed table: only the rows in view are mounted, so a 200-row page or a
 * 50k-row dataset stays smooth.
 */
export default function DataTable({ columns, rows, sort, dir, onSort, onEdit, onDelete, lang, t }) {
  const wrapRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setViewport(el.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const visible = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 4);
    const end = Math.min(rows.length, start + Math.ceil(viewport / ROW_HEIGHT) + 8);
    return { start, end };
  }, [scrollTop, viewport, rows.length]);

  const visibleCols = columns.filter((c) => !c.hidden);

  if (!rows.length) {
    return <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>{t('empty')}</div>;
  }

  return (
    <div className="card" style={{ padding: 0 }}>
      <div className="grid-wrap" ref={wrapRef} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
        <table className="grid">
          <thead>
            <tr>
              {visibleCols.map((col) => (
                <th key={col.key} style={{ width: col.width }} onClick={() => col.sortable && onSort(col.key)}>
                  {col.label[lang] || col.label.en}
                  {sort === col.key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              <th style={{ width: 110 }} />
            </tr>
          </thead>
          <tbody>
            {visible.start > 0 ? (
              <tr style={{ height: visible.start * ROW_HEIGHT }}><td colSpan={visibleCols.length + 1} /></tr>
            ) : null}
            {rows.slice(visible.start, visible.end).map((row) => (
              <tr key={row.id} style={{ height: ROW_HEIGHT }}>
                {visibleCols.map((col) => (
                  <td key={col.key} className={col.key === 'id' ? 'cell-muted' : ''}>
                    {statusPill(col, row, lang) || cellText(col, row, lang)}
                  </td>
                ))}
                <td>
                  <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                    <button className="btn ghost" onClick={() => onEdit(row)}>✎</button>
                    <button className="btn ghost" onClick={() => onDelete(row)}>🗑</button>
                  </div>
                </td>
              </tr>
            ))}
            {visible.end < rows.length ? (
              <tr style={{ height: (rows.length - visible.end) * ROW_HEIGHT }}><td colSpan={visibleCols.length + 1} /></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
