import React, { useEffect, useState } from 'react';
import { api, unwrap } from '../api.js';

function money(value, lang) {
  return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function cell(col, row, lang) {
  const value = col.type === 'ref' ? (row[`${col.key}__label`] || row[col.key]) : row[col.key];
  if (col.type === 'select') {
    const option = (col.options || []).find((o) => o.value === value);
    return option ? (option.label[lang] || option.label.en) : value;
  }
  if (col.type === 'boolean') return value ? (lang === 'ar' ? 'نعم' : 'Yes') : (lang === 'ar' ? 'لا' : 'No');
  if (col.type === 'money') return money(value, lang);
  return value === null || value === undefined ? '' : String(value);
}

/** Cards and tables come from the entity descriptors — no clinic or shop code here. */
export default function Dashboard({ t, lang, onNavigate }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    unwrap(api.dashboard()).then(setData).catch(() => setData(null));
  }, []);

  if (!data) return <div className="card">{t('empty')}</div>;

  return (
    <div>
      <div className="grid-cards">
        {data.cards.map((card) => (
          <div className="card stat-card" key={card.key} onClick={() => onNavigate(card.key)} style={{ cursor: 'pointer' }}>
            <div className="stat-label">{card.label[lang] || card.label.en}</div>
            <div className="stat-value">{money(card.count, lang)}</div>
            <div className="stat-hint">{t('total')}</div>
          </div>
        ))}
        {data.money ? (
          <>
            <div className="card stat-card">
              <div className="stat-label">{t('revenue')}</div>
              <div className="stat-value">{money(data.money.total, lang)}</div>
              <div className="stat-hint">{t('total')}</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label">{t('collected')}</div>
              <div className="stat-value">{money(data.money.paid, lang)}</div>
              <div className="stat-hint">{`${t('outstanding')}: ${money(data.money.outstanding, lang)}`}</div>
            </div>
          </>
        ) : null}
      </div>

      {data.recent.map((block) => (
        <div key={block.key}>
          <h2 className="section-title">{t('recent')} — {block.label[lang] || block.label.en}</h2>
          <div className="card" style={{ padding: 0 }}>
            <table className="grid">
              <thead><tr>{block.columns.map((col) => <th key={col.key}>{col.label[lang] || col.label.en}</th>)}</tr></thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row.id}>{block.columns.map((col) => <td key={col.key}>{cell(col, row, lang)}</td>)}</tr>
                ))}
                {!block.rows.length ? <tr><td colSpan={block.columns.length} className="cell-muted">{t('empty')}</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div className="row" style={{ marginTop: 18 }}>
        {data.cards.map((card) => (
          <button className="btn" key={card.key} onClick={() => onNavigate(card.key)}>{card.label[lang] || card.label.en}</button>
        ))}
        <button className="btn" onClick={() => onNavigate('settings')}>{t('exportAll')}</button>
      </div>
    </div>
  );
}
