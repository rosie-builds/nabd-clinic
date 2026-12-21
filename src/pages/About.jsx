import React from 'react';

/** Version / edition / brand details. In FULL builds this is the only place the license appears. */
export default function About({ t, lang, info, license }) {
  const rows = [
    [t('version'), info ? info.version : '—'],
    [t('edition'), info ? (info.edition === 'full' ? t('fullEdition') : t('subscriptionEdition')) : '—'],
    [t('license'), license && license.ok ? license.message : '—'],
    [t('hwid'), license ? license.hwid : '—'],
    [lang === 'ar' ? 'كود المنتج' : 'Product code', info ? info.product : '—'],
    [lang === 'ar' ? 'العلامة' : 'Brand', info && info.brand ? `${info.brand.vendor} · ${info.brand.author}` : '—'],
    [lang === 'ar' ? 'فولدر البيانات' : 'Data folder', info && info.paths ? info.paths.data : '—'],
  ];
  return (
    <div className="settings-grid">
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('about')}</h2>
        <p className="hint">{t('aboutText')}</p>
        <div className="list" style={{ marginTop: 12 }}>
          {rows.map(([label, value]) => (
            <div className="list-row" key={label}>
              <span className="cell-muted" style={{ minWidth: 130 }}>{label}</span>
              <span className="mono" style={{ wordBreak: 'break-all' }}>{String(value)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
