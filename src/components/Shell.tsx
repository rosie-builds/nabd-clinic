import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate, useRoute } from '../lib/router';
import { api } from '../lib/api';
import { formatDate, todayISO } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import type { Patient } from '../lib/types';
import { Avatar } from './ui';
import {
  IconCalendar, IconChart, IconGrid, IconNote, IconPulse, IconReceipt, IconSearch, IconSettings,
  IconStethoscope, IconUsers,
} from './icons';

type NavItem = { path: string; label: string; labelEn: string; icon: React.ReactNode; badge?: number };

export function Shell({ children }: { children: React.ReactNode }) {
  const { lang, setLang, L } = useI18n();
  const { settings, doctors } = useStore();
  const route = useRoute();
  const [todayCount, setTodayCount] = useState(0);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const debounced = useDebounced(query, 220);

  useEffect(() => {
    let alive = true;
    api.appointments.summary(todayISO())
      .then((rows) => { if (alive) setTodayCount(rows.reduce((sum, row) => sum + row.n, 0)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [route.path]);

  useEffect(() => {
    if (!debounced.trim()) { setResults([]); return; }
    let alive = true;
    api.patients.list({ q: debounced.trim(), page: 1, pageSize: 6 })
      .then((page) => { if (alive) setResults(page.rows); })
      .catch(() => {});
    return () => { alive = false; };
  }, [debounced]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nav: NavItem[] = [
    { path: '/', label: 'لوحة التحكم', labelEn: 'Dashboard', icon: <IconGrid /> },
    { path: '/patients', label: 'المرضى', labelEn: 'Patients', icon: <IconUsers /> },
    { path: '/appointments', label: 'المواعيد', labelEn: 'Appointments', icon: <IconCalendar />, badge: todayCount || undefined },
    { path: '/doctors', label: 'الأطباء', labelEn: 'Doctors', icon: <IconStethoscope /> },
    { path: '/visits', label: 'الزيارات', labelEn: 'Visits', icon: <IconNote /> },
    { path: '/invoices', label: 'الفواتير', labelEn: 'Invoices', icon: <IconReceipt /> },
    { path: '/reports', label: 'التقارير', labelEn: 'Reports', icon: <IconChart /> },
    { path: '/settings', label: 'الإعدادات', labelEn: 'Settings', icon: <IconSettings /> },
  ];

  const firstSegment = route.segments[0] || '';
  const isActive = (path: string) => (path === '/' ? firstSegment === '' : path.slice(1) === firstSegment);

  const title = useMemo(() => {
    const segments = route.segments;
    if (!segments.length) return L('لوحة التحكم', 'Dashboard');
    const first = segments[0];
    if (first === 'patients') return segments[1] ? L('ملف المريض', 'Patient file') : L('المرضى', 'Patients');
    if (first === 'appointments') return L('المواعيد', 'Appointments');
    if (first === 'doctors') return L('الأطباء', 'Doctors');
    if (first === 'visits') {
      if (segments[1] === 'new') return L('زيارة جديدة', 'New visit');
      return segments[1] ? L('تفاصيل الزيارة', 'Visit details') : L('الزيارات', 'Visits');
    }
    if (first === 'invoices') {
      if (segments[1] === 'cash') return L('تقرير الكاش اليومي', 'Daily cash report');
      return segments[1] ? L('فاتورة', 'Invoice') : L('الفواتير', 'Invoices');
    }
    if (first === 'reports') return L('التقارير', 'Reports');
    if (first === 'settings') return L('الإعدادات', 'Settings');
    return 'نبض';
  }, [route.path, lang]);

  const clinicName = lang === 'ar' ? settings.clinic_name_ar : settings.clinic_name_en;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><IconPulse size={24} /></div>
          <div>
            <div className="brand-name">{L('نبض', 'Nabd')}</div>
            <div className="brand-sub">{L('إدارة العيادة', 'Clinic manager')}</div>
          </div>
        </div>

        <div className="nav-group">
          <div className="nav-label">{L('العمل اليومي', 'Daily work')}</div>
          {nav.slice(0, 6).map((item) => (
            <button key={item.path} className={`nav-item ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
              {item.icon}
              <span>{lang === 'ar' ? item.label : item.labelEn}</span>
              {item.badge ? <span className="badge-count num">{item.badge}</span> : null}
            </button>
          ))}
        </div>

        <div className="nav-group">
          <div className="nav-label">{L('المتابعة', 'Insight')}</div>
          {nav.slice(6).map((item) => (
            <button key={item.path} className={`nav-item ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
              {item.icon}
              <span>{lang === 'ar' ? item.label : item.labelEn}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="clinic-card">
            <div className="name truncate">{clinicName}</div>
            <div className="meta">{doctors.filter((doctor) => doctor.active).length} {L('أطباء', 'doctors')} · {formatDate(todayISO(), lang, { weekday: true })}</div>
          </div>
          <div className="lang-switch">
            <button className={lang === 'ar' ? 'on' : ''} onClick={() => { setLang('ar'); api.settings.save({ language: 'ar' }).catch(() => {}); }}>العربية</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => { setLang('en'); api.settings.save({ language: 'en' }).catch(() => {}); }}>English</button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-titles">
            <div className="crumb">{L('نبض', 'Nabd')} / {title}</div>
            <h1>{title}</h1>
          </div>

          <div className="topbar-actions">
            <div className="global-search">
              <IconSearch />
              <input
                ref={inputRef}
                value={query}
                placeholder={L('ابحث عن مريض، كود، أو هاتف…', 'Search patient, code or phone…')}
                onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 140)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    navigate(`/patients?q=${encodeURIComponent(query)}`);
                    setSearchOpen(false);
                  }
                }}
              />
              {searchOpen && query.trim() ? (
                <div className="search-pop">
                  {results.length ? results.map((patient) => (
                    <button key={patient.id} onMouseDown={() => { navigate(`/patients/${patient.id}`); setQuery(''); setSearchOpen(false); }}>
                      <Avatar name={patient.name_ar} size="sm" />
                      <span className="grow" style={{ textAlign: 'start' }}>
                        <span className="strong small" style={{ display: 'block' }}>{patient.name_ar}</span>
                        <span className="tiny muted">{patient.code} · {patient.phone}</span>
                      </span>
                    </button>
                  )) : <div className="small muted" style={{ padding: '10px 12px' }}>{L('لا نتائج', 'No results')}</div>}
                </div>
              ) : null}
            </div>
            <div className="chip" style={{ height: 34 }}>
              <IconCalendar size={15} />
              {formatDate(todayISO(), lang, { weekday: true })}
            </div>
          </div>
        </header>

        <main className="page" id="page-scroll">
          <div className="page-inner">{children}</div>
        </main>
      </div>
    </div>
  );
}
