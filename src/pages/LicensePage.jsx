import React from 'react';
import { api, unwrap } from '../api.js';

export default function LicensePage({ t, lang, status, toast }) {
  const info = status || {};
  return (
    <div className="settings-grid">
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('license')}</h2>
        <div className="status-line">
          <span className={`pill ${info.ok ? 'green' : 'red'}`}>{info.ok ? t('status') : '✕'}</span>
          <span>{info.message}</span>
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label>{t('hwid')}</label>
          <div className="row">
            <span className="hwid">{info.hwid || '—'}</span>
            <button className="btn" onClick={async () => { await unwrap(api.copyHwid()); toast(t('copy')); }}>{t('copy')}</button>
          </div>
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <label>{t('edition')}</label>
          <span>{info.edition === 'full' ? t('fullEdition') : t('subscriptionEdition')}</span>
        </div>
        {info.daysLeft !== undefined && info.daysLeft !== null ? (
          <div className="field" style={{ marginTop: 12 }}>
            <label>{t('daysLeft')}</label>
            <span>{info.daysLeft} {t('day')}</span>
          </div>
        ) : null}
        {info.expiresAt ? (
          <div className="field" style={{ marginTop: 12 }}>
            <label>{t('status')}</label>
            <span className="mono">{new Date(info.expiresAt * 1000).toISOString().slice(0, 10)}</span>
          </div>
        ) : null}
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('activate')}</h2>
        <ActivationBox t={t} toast={toast} />
      </section>
    </div>
  );
}

function ActivationBox({ t, toast }) {
  const [key, setKey] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState(null);

  return (
    <div>
      <div className="field">
        <label>{t('licenseKey')}</label>
        <textarea className="key-input" rows={4} value={key} onChange={(e) => setKey(e.target.value)} placeholder="MFT1...." />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn primary" disabled={busy || !key.trim()} onClick={async () => {
          setBusy(true);
          try {
            const res = await unwrap(api.licenseActivate(key.trim()));
            setResult(res);
            toast(res.ok ? res.message : res.message, res.ok ? 'ok' : 'error');
          } catch (error) { toast(error.message, 'error'); } finally { setBusy(false); }
        }}>{t('activate')}</button>
      </div>
      {result ? <p className="hint" style={{ marginTop: 10 }}>{result.message}</p> : null}
    </div>
  );
}
