import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, unwrap } from './api.js';
import { makeT } from './i18n.js';
import { Icon } from './components/Icons.jsx';
import Toasts from './components/Toasts.jsx';
import Board from './pages/Board.jsx';
import Patients from './pages/Patients.jsx';
import EntityPage from './pages/EntityPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import LicensePage from './pages/LicensePage.jsx';
import About from './pages/About.jsx';
import Activation from './pages/Activation.jsx';
import './board.css';

const NAV = [
  { group: 'main', items: [{ key: 'dashboard', label: ['لوحة التحكم', 'Dashboard'], icon: 'dashboard' }, { key: 'patients', label: ['المرضى', 'Patients'], icon: 'patients', badge: 'patients' }] },
  { group: 'clinic', items: [{ key: 'appointments', label: ['المواعيد', 'Appointments'], icon: 'calendar' }, { key: 'invoices', label: ['الفواتير', 'Invoices'], icon: 'invoice' }] },
  { group: 'admin', items: [{ key: 'settings', label: ['الإعدادات', 'Settings'], icon: 'settings' }, { key: 'license', label: ['الترخيص', 'License'], icon: 'key' }, { key: 'about', label: ['عن البرنامج', 'About'], icon: 'info' }] },
];

const TITLES = {
  dashboard: ['لوحة التحكم', 'Dashboard'],
  patients: ['المرضى', 'Patients'],
  appointments: ['المواعيد', 'Appointments'],
  invoices: ['الفواتير', 'Invoices'],
  settings: ['الإعدادات', 'Settings'],
  license: ['الترخيص', 'License'],
  about: ['عن البرنامج', 'About'],
};

export default function App() {
  const [info, setInfo] = useState(null);
  const [entities, setEntities] = useState([]);
  const [settings, setSettings] = useState({ language: 'ar', theme: 'light', pageSize: 25 });
  const [license, setLicense] = useState(null);
  const [page, setPage] = useState((window.location.hash || '#/dashboard').replace('#/', '') || 'dashboard');
  const [toasts, setToasts] = useState([]);
  const [notifs, setNotifs] = useState({ items: [], unread: 0 });
  const [notifOpen, setNotifOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState({ patients: 0 });

  const lang = settings.language === 'en' ? 'en' : 'ar';
  const t = useMemo(() => makeT(lang), [lang]);
  const L = (pair) => pair[lang === 'ar' ? 0 : 1];

  const toast = useCallback((text, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list, { id, text, kind }]);
    setTimeout(() => setToasts((list) => list.filter((item) => item.id !== id)), 3200);
  }, []);

  const loadNotifications = useCallback(async () => {
    try { setNotifs(await unwrap(api.notifications())); } catch (error) { /* ignore */ }
  }, []);

  useEffect(() => {
    (async () => {
      const [appInfo, ents, st, status] = await Promise.all([
        unwrap(api.info()), unwrap(api.entities()), unwrap(api.settings()), unwrap(api.licenseStatus()),
      ]);
      setInfo(appInfo); setEntities(ents || []); setSettings((prev) => ({ ...prev, ...(st || {}) })); setLicense(status);
      try {
        const patients = await unwrap(api.list('patients', { page: 1, pageSize: 1 }));
        setCounts({ patients: patients.total });
      } catch (error) { /* ignore */ }
      await loadNotifications();
    })();
    api.onNotificationsChanged(loadNotifications);
    const onHash = () => setPage((window.location.hash || '#/dashboard').replace('#/', '') || 'dashboard');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [loadNotifications]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [settings.theme, lang]);

  const navigate = (key) => { window.location.hash = `#/${key}`; setPage(key); setSearch(''); };
  const updateSetting = async (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    try { await unwrap(api.setSetting(key, value)); } catch (error) { toast(error.message, 'error'); }
  };

  const blocked = license && license.ok === false && license.code !== 'OK_EDITION_FULL';
  if (license && blocked) {
    return (
      <Activation t={t} status={license} appName={L(['نبض — إدارة العيادة', 'Nabd Clinic'])} brand={info && info.brand} icon="🩺"
        onActivate={async (key) => {
          const result = await unwrap(api.licenseActivate(key));
          if (result.ok) { setLicense(result.status || result); toast(t('saved')); } else toast(result.message || result.code, 'error');
          return result;
        }}
        onCopy={async () => { await unwrap(api.copyHwid()); toast(t('copy')); }} />
    );
  }

  const title = TITLES[page] || TITLES.dashboard;
  const isEntity = entities.some((e) => e.key === page);

  return (
    <div className="nv-app">
      <aside className="nv-side">
        <div className="nv-brand">
          <div className="nv-mark"><Icon.pulse size={20} /></div>
          <div><b>{L(['نبض', 'Nabd'])}</b><small>{L(['مركز طبي متكامل', 'Medical center'])}</small></div>
        </div>
        {NAV.filter((section) => !(info && info.edition === 'full' && section.items.some((i) => i.key === 'license'))).map((section) => (
          <div key={section.group}>
            <div className="nv-lab">{L([{ main: 'الرئيسية', clinic: 'العيادة', admin: 'الإدارة' }[section.group], { main: 'Main', clinic: 'Clinic', admin: 'Admin' }[section.group]])}</div>
            <div className="nv-nav">
              {section.items.map((item) => {
                const ItemIcon = Icon[item.icon];
                return (
                  <button key={item.key} className={page === item.key ? 'on' : ''} onClick={() => navigate(item.key)}>
                    <ItemIcon size={18} />
                    {L(item.label)}
                    {item.badge === 'patients' && counts.patients ? <span className="cnt">{counts.patients.toLocaleString('en-US')}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="nv-up">
          <div className="t">{L(['هدف الشهر', 'Monthly target'])}</div>
          <div className="v">{L(['من 50,000 ج.م', 'of 50,000 EGP'])}</div>
          <div className="bar"><i style={{ width: '62%' }} /></div>
        </div>
        <div className="nv-me">
          <div className="av">{L(['د', 'D'])}</div>
          <div><div className="n">{L(['د. سارة منصور', 'Dr. Sara Mansour'])}</div><div className="r">{L(['مديرة المركز', 'Center manager'])}</div></div>
        </div>
      </aside>

      <div className="nv-main">
        <header className="nv-top">
          <div className="nv-title">
            <h1>{L(title)}</h1>
            <p>{L([`ملف نشط · ${counts.patients.toLocaleString('en-US')} مريض`, `${counts.patients.toLocaleString('en-US')} patients on file`])}</p>
          </div>
          <div className="nv-spacer" />
          {page === 'dashboard' ? (
            <>
              <button className="nv-chip on">{L(['اليوم', 'Today'])}</button>
              <button className="nv-chip">{L(['آخر 14 يوم', 'Last 14 days'])}</button>
            </>
          ) : null}
          {isEntity ? (
            <div className="nv-search" style={{ width: 240, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--card)' }}>
              <Icon.search size={16} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} />
            </div>
          ) : null}
          <button className="nv-icon-btn" onClick={() => { setNotifOpen((v) => !v); loadNotifications(); }} title={t('notifications')}>
            <Icon.bell size={17} />
            {notifs.unread ? <span className="cnt" style={{ position: 'absolute', top: -4, insetInlineEnd: -4, background: 'var(--pink)', color: '#fff', borderRadius: 99, fontSize: 9, padding: '1px 5px' }}>{notifs.unread}</span> : null}
          </button>
          <button className="nv-icon-btn" onClick={() => updateSetting('theme', settings.theme === 'dark' ? 'light' : 'dark')} title={t('theme')}>
            {settings.theme === 'dark' ? <Icon.sun size={17} /> : <Icon.moon size={17} />}
          </button>
          <button className="nv-icon-btn" onClick={() => updateSetting('language', lang === 'ar' ? 'en' : 'ar')} style={{ fontSize: 12, fontWeight: 600 }}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button className="nv-btn primary" onClick={() => navigate('patients')}><Icon.plus size={16} />{L(['مريض جديد', 'New patient'])}</button>
        </header>

        {notifOpen ? (
          <div className="nv-panel" style={{ position: 'absolute', insetInlineEnd: 26, top: 62, width: 320, zIndex: 40 }}>
            <h3>{t('notifications')}</h3>
            {notifs.items.length ? notifs.items.slice(0, 6).map((item) => (
              <div className="nv-line" key={item.id}><span>{item.title}</span><span className="end" style={{ fontSize: 10.5, color: 'var(--faint)' }}>{item.body}</span></div>
            )) : <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8 }}>{t('noNotifications')}</p>}
          </div>
        ) : null}

        <div className="nv-body">
          {page === 'dashboard' ? <Board lang={lang} L={L} navigate={navigate} /> : null}
          {page === 'patients' ? <Patients lang={lang} L={L} toast={toast} search={search} onSearch={setSearch} /> : null}
          {isEntity && page !== 'patients' ? (
            <EntityPage key={page} entityKey={page} entity={entities.find((e) => e.key === page)} t={t} lang={lang} settings={settings} search={search} toast={toast} />
          ) : null}
          {page === 'settings' ? <SettingsPage t={t} lang={lang} settings={settings} updateSetting={updateSetting} toast={toast} info={info} /> : null}
          {page === 'license' && !(info && info.edition === 'full') ? <LicensePage t={t} lang={lang} status={license} toast={toast} /> : null}
          {page === 'about' ? <About t={t} lang={lang} info={info} license={license} /> : null}
        </div>

        <nav className="nv-mobile">
          {[['dashboard', 'dashboard'], ['patients', 'patients']].map(([key, icon]) => {
            const MobileIcon = Icon[icon];
            return (
              <button key={key} className={page === key ? 'on' : ''} onClick={() => navigate(key)}>
                <MobileIcon size={20} />
                {L(TITLES[key])}
              </button>
            );
          })}
          <button onClick={() => navigate('patients')}><span className="fab"><Icon.plus size={20} /></span></button>
          {[['appointments', 'calendar'], ['invoices', 'invoice']].map(([key, icon]) => {
            const MobileIcon = Icon[icon];
            return (
              <button key={key} className={page === key ? 'on' : ''} onClick={() => navigate(key)}>
                <MobileIcon size={20} />
                {L(TITLES[key])}
              </button>
            );
          })}
        </nav>
      </div>
      <Toasts items={toasts} />
    </div>
  );
}
