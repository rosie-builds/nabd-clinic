import React, { useEffect, useState } from 'react';
import { api, unwrap } from '../api.js';

export default function SettingsPage({ t, lang, settings, updateSetting, toast, info }) {
  const [backups, setBackups] = useState([]);
  const [volumes, setVolumes] = useState(null);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState('');
  const [updateResult, setUpdateResult] = useState(null);

  const loadBackups = async () => {
    try { setBackups(await unwrap(api.backupList())); } catch (error) { /* ignore */ }
  };
  useEffect(() => { loadBackups(); }, []);

  const run = async (label, fn) => {
    setBusy(label);
    try { return await fn(); } catch (error) { toast(error.message, 'error'); return null; } finally { setBusy(''); }
  };

  return (
    <div className="settings-grid">
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('settings')}</h2>
        <div className="field">
          <label>{t('language')}</label>
          <select value={settings.language} onChange={(e) => updateSetting('language', e.target.value)}>
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <label>{t('theme')}</label>
          <select value={settings.theme} onChange={(e) => updateSetting('theme', e.target.value)}>
            <option value="light">{t('light')}</option>
            <option value="dark">{t('dark')}</option>
          </select>
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <label>{t('pageSize')}</label>
          <select value={settings.pageSize} onChange={(e) => updateSetting('pageSize', Number(e.target.value))}>
            {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <label>{t('autoBackup')}</label>
          <input type="number" min="0" value={settings.autoBackupMinutes} onChange={(e) => updateSetting('autoBackupMinutes', Number(e.target.value))} />
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <label>{t('keep')}</label>
          <input type="number" min="1" max="60" value={settings.autoBackupKeep} onChange={(e) => updateSetting('autoBackupKeep', Number(e.target.value))} />
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('exportAll')}</h2>
        <p className="hint">{lang === 'ar' ? 'يصدّر كل الجداول JSON + CSV + نسخة قاعدة بيانات كاملة في فولدر تختاره.' : 'Exports every table as JSON + CSV plus a full database snapshot into a folder you pick.'}</p>
        <div className="row">
          <button className="btn primary" disabled={busy === 'all'} onClick={() => run('all', async () => {
            const result = await unwrap(api.exportAll());
            if (result && result.canceled) return;
            toast(`${result.written.length} ${t('rows')}`);
          })}>⤓ {t('exportAll')}</button>
        </div>

        <h2 className="section-title">{t('backups')}</h2>
        <div className="row">
          <button className="btn" disabled={busy === 'backup'} onClick={() => run('backup', async () => {
            const result = await unwrap(api.backupNow());
            toast(result.name); loadBackups();
          })}>🗄 {t('backupNow')}</button>
          <button className="btn" onClick={() => run('restore', () => unwrap(api.backupRestore()))}>♻ {t('restore')}</button>
          <button className="btn ghost" onClick={() => api.openBackupsFolder()}>{lang === 'ar' ? 'افتح الفولدر' : 'Open folder'}</button>
        </div>
        <div className="list" style={{ marginTop: 10 }}>
          {backups.slice(0, 6).map((item) => (
            <div className="list-row" key={item.name}>
              <span className="mono">{item.name}</span>
              <div style={{ flex: 1 }} />
              <span className="cell-muted">{Math.round(item.size / 1024)} KB</span>
            </div>
          ))}
          {!backups.length ? <div className="hint">{t('empty')}</div> : null}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('usb')}</h2>
        <p className="hint">{lang === 'ar' ? 'نسخة مشفّرة مربوطة بالجهاز على الفلاشة. الاستعادة تحتاج نفس كلمة السر.' : 'Encrypted copy bound to this machine. Restoring needs the same passphrase.'}</p>
        <div className="field">
          <label>{t('passphrase')}</label>
          <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} placeholder="••••••" />
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" disabled={busy === 'detect'} onClick={() => run('detect', async () => setVolumes(await unwrap(api.usbDetect())))}>🔍 {t('detectUsb')}</button>
          <button className="btn" disabled={busy === 'restore-usb'} onClick={() => run('restore-usb', () => unwrap(api.usbRestore(passphrase)))}>♻ {t('usbRestore')}</button>
        </div>
        <div className="list" style={{ marginTop: 10 }}>
          {volumes ? (volumes.length ? volumes.map((volume) => (
            <div className="list-row" key={volume.path}>
              <span>{volume.label}</span>
              <span className="mono cell-muted">{volume.path}</span>
              <div style={{ flex: 1 }} />
              <button className="btn primary" disabled={!passphrase || busy === volume.path} onClick={() => run(volume.path, async () => {
                const result = await unwrap(api.usbCopy(volume.path, passphrase));
                toast(`${t('usbCopy')}: ${result.name}`);
              })}>⤓ {t('usbCopy')}</button>
            </div>
          )) : <div className="hint">{lang === 'ar' ? 'مفيش فلاشة موصولة' : 'No USB drive found'}</div>) : null}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>{t('update')}</h2>
        <p className="hint">{lang === 'ar' ? 'التحديث لازم يكون موقّع بمفتاح محمد. أي مانيفست غير موقّع أو هاش غلط بيترفض.' : 'Updates must be signed. Unsigned manifests or wrong hashes are refused.'}</p>
        <div className="row">
          <button className="btn" disabled={busy === 'update'} onClick={() => run('update', async () => {
            const result = await unwrap(api.updateCheck());
            setUpdateResult(result);
            if (result && result.canceled) return;
            toast(result.ok ? `${t('update')} ${result.to}` : `${result.error}`, result.ok ? 'ok' : 'error');
          })}>⟳ {t('checkUpdate')}</button>
        </div>
        {updateResult && !updateResult.canceled ? (
          <div className="list" style={{ marginTop: 10 }}>
            <div className="list-row"><span>{updateResult.ok ? `${updateResult.from} → ${updateResult.to}` : updateResult.error}</span></div>
          </div>
        ) : null}
        <div className="hint" style={{ marginTop: 12 }}>
          {t('version')}: <span className="mono">{info ? info.version : ''}</span> · {t('edition')}: {info ? (info.edition === 'full' ? t('fullEdition') : t('subscriptionEdition')) : ''}
        </div>
      </section>
    </div>
  );
}
