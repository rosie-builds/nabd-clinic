import React, { useState } from 'react';

export default function Activation({ t, status, appName, brand, icon, onActivate, onCopy }) {
  const [key, setKey] = useState('');
  const [message, setMessage] = useState(status.message || '');
  const [busy, setBusy] = useState(false);

  return (
    <div className="activation">
      <div className="card activation-card">
        <div className="row" style={{ gap: 14, marginBottom: 16 }}>
          <div className="activation-logo">{icon || (appName || 'ن').trim().slice(0, 1)}</div>
          <div>
            <h2 style={{ margin: 0 }}>{appName}</h2>
            <div className="hint">{t('activationTitle')}</div>
          </div>
        </div>

        <div className="field">
          <label>{t('hwid')}</label>
          <div className="row">
            <span className="hwid">{status.hwid || '—'}</span>
            <button className="btn" onClick={onCopy}>{t('copy')}</button>
          </div>
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label>{t('licenseKey')}</label>
          <textarea className="key-input" rows={5} value={key} onChange={(e) => setKey(e.target.value)} placeholder="MFT1...." />
        </div>

        {message ? <p className="hint" style={{ color: 'var(--danger)' }}>{message}</p> : null}
        {status.code === 'ERR_EXPIRED' || status.code === 'OK_GRACE' ? (
          <p className="hint" style={{ fontWeight: 600 }}>{t('renewNote')}</p>
        ) : null}

        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn primary" disabled={busy || !key.trim()} onClick={async () => {
            setBusy(true);
            const result = await onActivate(key.trim());
            setMessage(result && result.message ? result.message : '');
            setBusy(false);
          }}>{t('activateNow')}</button>
          <span className="hint">{t('activationHint')}</span>
        </div>

        <div className="brand-lockup">
          <span>{brand ? brand.vendor : 'Nexus Arab'}</span>
          <span className="dot">•</span>
          <span>{brand ? brand.author : 'Mohamed-Nitro'}</span>
        </div>
      </div>
    </div>
  );
}
