import React, { useEffect, useMemo, useState } from 'react';
import { api, unwrap } from '../api.js';
import { AreaChart, Donut, Sparkline } from '../components/Charts.jsx';
import { Icon } from '../components/Icons.jsx';

const STATUS = {
  booked: { ar: 'في الانتظار', en: 'Waiting', tone: 'amber' },
  done: { ar: 'تم', en: 'Done', tone: 'mint' },
  cancelled: { ar: 'ملغي', en: 'Cancelled', tone: 'pink' },
  no_show: { ar: 'لم يحضر', en: 'No show', tone: 'pink' },
};
const STATUS_COLOR = { booked: 'var(--amber)', done: 'var(--mint)', cancelled: 'var(--pink)', no_show: 'var(--faint)' };
const AVATAR = ['#EFECFF', '#E4F8F2', '#FEF4E2', '#FDECF3', '#E8F1FF'];
const AVATAR_INK = ['#5B4BD6', '#0E8A6C', '#A9711A', '#C43D77', '#2A6FD6'];

const day = (value) => String(value || '').slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);
const money = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });

export default function Board({ lang, L, navigate }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      const [patients, appointments, invoices] = await Promise.all([
        unwrap(api.list('patients', { page: 1, pageSize: 500 })),
        unwrap(api.list('appointments', { page: 1, pageSize: 500 })),
        unwrap(api.list('invoices', { page: 1, pageSize: 500 })),
      ]);
      setData({ patients: patients.rows, appointments: appointments.rows, invoices: invoices.rows });
    })().catch(() => setData({ patients: [], appointments: [], invoices: [] }));
  }, []);

  const derived = useMemo(() => {
    if (!data) return null;
    const month = today().slice(0, 7);
    const monthRevenue = data.invoices.filter((i) => day(i.issue_date).startsWith(month)).reduce((sum, i) => sum + Number(i.total || 0), 0);
    const todaysVisits = data.appointments.filter((a) => day(a.scheduled_at) === today());
    const waiting = todaysVisits.filter((a) => a.status === 'booked').length;
    const newPatients = data.patients.filter((p) => day(p.created_at) >= new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)).length;
    const avgDuration = data.appointments.length
      ? Math.round(data.appointments.reduce((sum, a) => sum + Number(a.duration_min || 0), 0) / data.appointments.length)
      : 0;

    const days = Array.from({ length: 14 }, (_, index) => new Date(Date.now() - (13 - index) * 86400000).toISOString().slice(0, 10));
    const revenueSeries = days.map((d) => data.invoices.filter((i) => day(i.issue_date) === d).reduce((sum, i) => sum + Number(i.total || 0), 0));
    const visitSeries = days.map((d) => data.appointments.filter((a) => day(a.scheduled_at) === d).length);
    const labels = days.map((d, index) => (index % 3 === 0 ? d.slice(8) : ''));

    const byStatus = ['booked', 'done', 'cancelled', 'no_show'].map((status) => ({
      label: STATUS[status][lang] || STATUS[status].en,
      value: data.appointments.filter((a) => a.status === status).length,
      color: STATUS_COLOR[status],
    })).filter((segment) => segment.value > 0);

    const unpaid = data.invoices.filter((i) => i.status !== 'paid');
    const outstanding = unpaid.reduce((sum, i) => sum + (Number(i.total || 0) - Number(i.paid || 0)), 0);

    const doctors = Object.entries(data.appointments.reduce((acc, a) => {
      const key = a.doctor || '—';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3);

    const upcoming = [...data.appointments]
      .filter((a) => day(a.scheduled_at) >= today())
      .sort((a, b) => String(a.scheduled_at).localeCompare(String(b.scheduled_at)))
      .slice(0, 6);

    return { monthRevenue, todaysVisits, waiting, newPatients, avgDuration, revenueSeries, visitSeries, labels, byStatus, unpaid, outstanding, doctors, upcoming };
  }, [data, lang]);

  if (!derived) return <div className="nv-panel">{L(['جارٍ التحميل…', 'Loading…'])}</div>;

  const kpi = (label, value, hint, extra) => (
    <div className={`nv-kpi ${extra === 'accent' ? 'accent' : ''}`}>
      {extra === 'accent' ? <span className="tag">+18%</span> : null}
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      <div className="h">{hint}</div>
    </div>
  );

  return (
    <div>
      <div className="nv-kpis">
        {kpi(L(['إيراد الشهر', 'Monthly revenue']), `${money(derived.monthRevenue)} ج.م`, L(['هدف الشهر 50,000 ج.م', 'Target 50,000 EGP']), 'accent')}
        {kpi(L(['زيارات النهارده', 'Visits today']), money(derived.todaysVisits.length), L([`${derived.waiting} في الانتظار`, `${derived.waiting} waiting`]))}
        {kpi(L(['مرضى جدد', 'New patients']), money(derived.newPatients), L(['آخر 7 أيام', 'Last 7 days']))}
        {kpi(L(['متوسط مدة الكشف', 'Avg. visit']), `${derived.avgDuration} ${L(['دقيقة', 'min'])}`, L(['من المواعيد المسجلة', 'From recorded visits']))}
      </div>

      <div className="nv-row two">
        <div className="nv-panel">
          <h3>
            {L(['حركة الزيارات والإيراد', 'Visits and revenue'])}
            <span className="legend">
              <span><i style={{ background: 'var(--violet)' }} />{L(['إيراد', 'Revenue'])}</span>
              <span><i style={{ background: 'var(--mint)' }} />{L(['زيارات', 'Visits'])}</span>
            </span>
          </h3>
          <AreaChart
            labels={derived.labels}
            series={[
              { name: 'revenue', values: derived.revenueSeries, color: 'var(--violet)', fill: true },
              { name: 'visits', values: derived.visitSeries, color: 'var(--mint)', dashed: true },
            ]}
          />
        </div>

        <div className="nv-panel">
          <h3>{L(['توزيع المواعيد', 'Appointments split'])}</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 10 }}>
            <Donut segments={derived.byStatus} centerValue={String(derived.byStatus.reduce((s, x) => s + x.value, 0))} centerLabel={L(['ميعاد', 'visits'])} />
            <div style={{ display: 'grid', gap: 8, flex: 1 }}>
              {derived.byStatus.map((segment) => (
                <div key={segment.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5 }}>
                  <i style={{ width: 8, height: 8, borderRadius: 99, background: segment.color, display: 'inline-block' }} />
                  <span style={{ color: 'var(--muted)' }}>{segment.label}</span>
                  <b style={{ marginInlineStart: 'auto' }}>{Math.round((segment.value / (derived.byStatus.reduce((s, x) => s + x.value, 0) || 1)) * 100)}%</b>
                </div>
              ))}
            </div>
          </div>
          <div className="nv-sec">
            <h4>{L(['أكتر الأطباء', 'Top doctors'])}</h4>
            {derived.doctors.map(([doctor, count]) => (
              <div className="nv-line" key={doctor}>
                <span>{doctor}</span>
                <span className="end" style={{ color: 'var(--muted)' }}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="nv-row two">
        <div className="nv-panel">
          <h3>
            {L(['مواعيد النهارده', "Today's appointments"])}
            <span className="legend"><span>{derived.todaysVisits.length} {L(['ميعاد', 'visits'])}</span></span>
          </h3>
          <div style={{ marginTop: 6 }}>
            {derived.upcoming.map((appointment, index) => {
              const status = STATUS[appointment.status] || STATUS.booked;
              return (
                <div className="nv-appt" key={appointment.id}>
                  <span className="time">{String(appointment.scheduled_at).slice(11, 16)}</span>
                  <span className="av" style={{ background: AVATAR[index % 5], color: AVATAR_INK[index % 5] }}>
                    {(appointment.patient_id__label || '?').slice(0, 1)}
                  </span>
                  <span className="who">
                    <b>{appointment.patient_id__label || '—'}</b>
                    <span>{appointment.doctor} · {appointment.duration_min} {L(['دقيقة', 'min'])}</span>
                  </span>
                  <span className="end">
                    <span className={`nv-tag ${status.tone}`}>{status[lang] || status.en}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{money(appointment.fee)} ج.م</span>
                  </span>
                </div>
              );
            })}
            {!derived.upcoming.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش مواعيد قادمة', 'No upcoming appointments'])}</p> : null}
          </div>
        </div>

        <div className="nv-panel">
          <h3>{L(['فواتير تحتاج تحصيل', 'Invoices to collect'])}</h3>
          <div style={{ marginTop: 6 }}>
            {derived.unpaid.slice(0, 4).map((invoice) => (
              <div className="nv-money" key={invoice.id}>
                <span className="num">{invoice.number}</span>
                <span style={{ color: 'var(--muted)', fontSize: 11.5 }}>{invoice.patient_id__label || '—'}</span>
                <b>{money(Number(invoice.total || 0) - Number(invoice.paid || 0))} ج.م</b>
              </div>
            ))}
            {!derived.unpaid.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['كل الفواتير مدفوعة', 'Everything is paid'])}</p> : null}
          </div>
          <div className="nv-total">
            <span>{L(['الإجمالي', 'Total'])}</span>
            <b>{money(derived.outstanding)} ج.م</b>
          </div>
          <div className="nv-note">
            <Icon.invoice size={15} />
            {L([`${derived.unpaid.length} فاتورة مفتوحة`, `${derived.unpaid.length} open invoices`])}
          </div>
        </div>
      </div>
    </div>
  );
}
