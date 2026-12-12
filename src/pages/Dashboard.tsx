import React, { useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useI18n, statusLabel, statusTone } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate } from '../lib/router';
import { formatDate, formatTime, money, number, todayISO, formatDate as fdate } from '../lib/format';
import { Avatar, Badge, Button, Card, CardHead, EmptyState, Loading, Stat } from '../components/ui';
import { AreaChart, BarList, Donut } from '../components/charts';
import { AppointmentSheet } from '../components/AppointmentSheet';
import { IconCalendar, IconCheckCircle, IconClock, IconNote, IconPlus, IconReceipt, IconUsers, IconWallet } from '../components/icons';

export function DashboardPage() {
  const { L, lang } = useI18n();
  const { settings, doctors } = useStore();
  const [focus, setFocus] = useState<number | null>(null);
  const { data, loading, reload } = useAsync(() => api.reports.dashboard({ date: todayISO() }), []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? L('صباح الخير', 'Good morning') : hour < 18 ? L('مساء الخير', 'Good afternoon') : L('مساء الخير', 'Good evening');

  if (loading && !data) return <Loading label={L('جارٍ تحميل لوحة التحكم…', 'Loading dashboard…')} />;
  if (!data) return <EmptyState title={L('لا توجد بيانات', 'No data yet')} />;

  const trendTotal = data.trend.reduce((sum, point) => sum + point.visits, 0);
  const trendRevenue = data.trend.reduce((sum, point) => sum + point.revenue, 0);
  const waiting = data.appointments.waiting + data.appointments.in_room;

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <h2 style={{ fontSize: 24 }}>{greeting} — {L('هذا ما يحدث في العيادة اليوم', 'here is the clinic today')}</h2>
          <p className="muted small">{formatDate(todayISO(), lang, { weekday: true })} · {L('آخر تحديث الآن', 'updated just now')}</p>
        </div>
        <div className="row">
          <Button icon={<IconCalendar size={16} />} onClick={() => navigate('/appointments?new=1')}>{L('موعد جديد', 'New appointment')}</Button>
          <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => navigate('/visits/new')}>{L('زيارة جديدة', 'New visit')}</Button>
        </div>
      </div>

      <div className="stat-grid">
        <Stat
          label={L('مواعيد اليوم', "Today's appointments")}
          value={number(data.appointments.total)}
          icon={<IconCalendar size={14} />}
          foot={<>{waiting ? <Badge tone="badge-amber">{waiting} {L('في الانتظار', 'waiting')}</Badge> : <span>{L('لا أحد في الانتظار', 'nobody waiting')}</span>} <span>{data.appointments.done} {L('مكتمل', 'done')}</span></>}
        />
        <Stat
          tone="teal"
          label={L('إيراد اليوم', "Today's revenue")}
          value={money(data.revenueToday, settings.currency, lang)}
          icon={<IconWallet size={14} />}
          foot={<span>{data.paymentsToday} {L('دفعة محصلة', 'payments collected')}</span>}
        />
        <Stat
          label={L('مرضى جدد هذا الشهر', 'New patients this month')}
          value={number(data.counts.new_patients)}
          icon={<IconUsers size={14} />}
          foot={<span>{L('إجمالي الملفات', 'Total files')} {number(data.counts.patients)}</span>}
        />
        <Stat
          tone="amber"
          label={L('مستحقات غير محصلة', 'Outstanding balance')}
          value={money(data.counts.outstanding, settings.currency, lang)}
          icon={<IconReceipt size={14} />}
          foot={<span>{data.counts.open_invoices} {L('فاتورة مفتوحة', 'open invoices')}</span>}
        />
      </div>

      <div className="grid-2-1">
        <Card>
          <CardHead
            title={L('جدول اليوم', "Today's schedule")}
            sub={`${data.schedule.length} ${L('موعد · مرتب حسب الوقت', 'appointments · sorted by time')}`}
            actions={<Button size="sm" variant="ghost" onClick={() => navigate('/appointments')}>{L('عرض الكل', 'View all')}</Button>}
          />
          {data.schedule.length ? (
            <div className="timeline">
              {data.schedule.map((appointment) => (
                <div className="timeline-row" key={appointment.id} onClick={() => setFocus(appointment.id)} style={{ cursor: 'pointer' }}>
                  <div className="timeline-time">{formatTime(appointment.starts_at, lang)}</div>
                  <div className="timeline-bar" style={{ background: appointment.doctor_color }} />
                  <div className="timeline-main">
                    <div className="row" style={{ gap: 8 }}>
                      <span className="strong">{appointment.patient_name}</span>
                      <span className="tiny muted">{appointment.patient_code}</span>
                      {appointment.patient_allergies ? <span className="badge badge-red">{appointment.patient_allergies}</span> : null}
                    </div>
                    <div className="tiny muted">{appointment.doctor_name} · {appointment.reason || L('كشف', 'Consultation')}</div>
                  </div>
                  <Badge tone={statusTone(appointment.status)} dot>{statusLabel(appointment.status, lang)}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<IconCalendar size={30} />} title={L('لا مواعيد اليوم', 'No appointments today')} hint={L('ابدأ بإضافة موعد جديد.', 'Add the first appointment.')} />
          )}
        </Card>

        <div className="stack">
          <Card>
            <CardHead
              title={L('حركة آخر ١٤ يومًا', 'Last 14 days')}
              sub={`${trendTotal} ${L('زيارة', 'visits')} · ${money(trendRevenue, settings.currency, lang)}`}
            />
            <div style={{ padding: '10px 16px 6px' }}>
              <AreaChart data={data.trend.map((point) => ({ label: point.day.slice(8), value: point.visits }))} height={150} />
              <div className="chart-legend" style={{ justifyContent: 'space-between', paddingTop: 4 }}>
                <span><span className="legend-dot" style={{ background: '#2456a6' }} />{L('زيارات يومية', 'Daily visits')}</span>
                <span>{L('الأعلى', 'Peak')}: {Math.max(...data.trend.map((point) => point.visits))}</span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={L('أكثر التشخيصات شيوعًا', 'Top diagnoses')} sub={L('آخر ٣٠ يومًا', 'last 30 days')} />
            <div className="card-body" style={{ paddingTop: 6 }}>
              <BarList
                items={data.topDiagnoses.map((row) => ({ label: row.diagnosis, value: row.n }))}
                formatValue={(value) => `${value}`}
                emptyLabel={L('لا توجد تشخيصات مسجلة', 'No diagnoses recorded')}
              />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid-1-1">
        <Card>
          <CardHead
            title={L('فواتير تحتاج متابعة', 'Invoices to follow up')}
            sub={L('أقدم الفواتير غير المسددة', 'oldest unpaid invoices')}
            actions={<Button size="sm" variant="ghost" onClick={() => navigate('/invoices?status=unpaid')}>{L('عرض الكل', 'View all')}</Button>}
          />
          {data.unpaid.length ? (
            <div className="timeline">
              {data.unpaid.map((invoice) => (
                <div className="timeline-row" key={invoice.id} onClick={() => navigate(`/invoices/${invoice.id}`)} style={{ cursor: 'pointer' }}>
                  <div className="timeline-main">
                    <div className="strong">{invoice.patient_name}</div>
                    <div className="tiny muted">{invoice.number} · {formatDate(invoice.issued_at, lang, { short: true })}</div>
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <div className="strong num">{money(invoice.total - invoice.paid, settings.currency, lang)}</div>
                    <div className="tiny muted">{L('متبقي', 'due')}</div>
                  </div>
                  <Badge tone={statusTone(invoice.status)}>{statusLabel(invoice.status, lang)}</Badge>
                </div>
              ))}
            </div>
          ) : <EmptyState title={L('كل الفواتير مسددة', 'Everything is paid')} />}
        </Card>

        <Card>
          <CardHead
            title={L('أطباء اليوم', 'Doctors today')}
            sub={`${doctors.filter((doctor) => doctor.active).length} ${L('طبيب نشط', 'active doctors')}`}
            actions={<Button size="sm" variant="ghost" onClick={() => navigate('/doctors')}>{L('إدارة', 'Manage')}</Button>}
          />
          <div className="timeline">
            {doctors.filter((doctor) => doctor.active).map((doctor) => (
              <div className="timeline-row" key={doctor.id}>
                <Avatar name={doctor.name_ar} color={doctor.color} size="sm" />
                <div className="timeline-main">
                  <div className="strong">{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</div>
                  <div className="tiny muted">{lang === 'ar' ? doctor.specialty_ar : doctor.specialty_en || doctor.specialty_ar}</div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Badge tone={doctor.today_visits ? 'badge-teal' : 'badge-muted'}>{doctor.today_visits || 0} {L('اليوم', 'today')}</Badge>
                  <Badge tone="badge-blue">{doctor.upcoming || 0} {L('قادم', 'upcoming')}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {focus ? <AppointmentSheet id={focus} onClose={() => setFocus(null)} onChanged={reload} /> : null}
    </div>
  );
}
