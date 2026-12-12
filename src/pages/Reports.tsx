import React, { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { addDaysISO, formatDate, money, number, todayISO } from '../lib/format';
import { statusLabel, statusTone, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate } from '../lib/router';
import { Badge, Button, Card, CardHead, EmptyState, Loading, Segmented, Stat, useToast } from '../components/ui';
import { AreaChart, BarList } from '../components/charts';
import { IconDownload, IconReceipt, IconUsers, IconWallet } from '../components/icons';

export function ReportsPage() {
  const { L, lang } = useI18n();
  const { settings, doctors } = useStore();
  const toast = useToast();
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const { from, to } = useMemo(() => {
    if (customFrom && customTo) return { from: customFrom, to: customTo };
    return { from: addDaysISO(todayISO(), -Number(range) + 1), to: todayISO() };
  }, [range, customFrom, customTo]);

  const summary = useAsync(() => api.reports.rangeSummary({ from, to }), [from, to]);
  const perDay = useAsync(() => api.reports.visitsPerDay({ from, to }), [from, to]);
  const byDoctor = useAsync(() => api.reports.revenueByDoctor({ from, to }), [from, to]);
  const diagnoses = useAsync(() => api.reports.topDiagnoses({ from, to, limit: 8 }), [from, to]);
  const unpaid = useAsync(() => api.reports.unpaid({ limit: 100 }), []);

  const stats = summary.data;
  const noShowRate = stats && stats.appointments ? stats.no_shows / stats.appointments : 0;

  async function exportUnpaid() {
    const rows = unpaid.data || [];
    const header = ['number', 'patient_code', 'patient_name', 'doctor', 'issued_at', 'total', 'paid', 'balance', 'age_days'];
    const csv = '\uFEFF' + [header.join(','), ...rows.map((row) => [
      row.number, row.patient_code, `"${row.patient_name}"`, `"${row.doctor_name || ''}"`, row.issued_at,
      row.total, row.paid, (row.total - row.paid).toFixed(2), row.age_days,
    ].join(','))].join('\r\n');
    try {
      const result = await api.dialog.saveFile({ defaultName: `unpaid-${todayISO()}.csv`, content: csv, filters: [{ name: 'CSV', extensions: ['csv'] }] });
      if (result.saved) toast.push(L('تم حفظ الملف', 'File saved'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    }
  }

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <h2 style={{ fontSize: 22 }}>{L('تقارير العيادة', 'Clinic reports')}</h2>
          <p className="muted small">{formatDate(from, lang)} — {formatDate(to, lang)}</p>
        </div>
        <div className="row wrap">
          <Segmented
            value={range}
            onChange={(next) => { setRange(next); setCustomFrom(''); setCustomTo(''); }}
            options={[{ value: '7', label: L('٧ أيام', '7 days') }, { value: '30', label: L('٣٠ يومًا', '30 days') }, { value: '90', label: L('٩٠ يومًا', '90 days') }]}
          />
          <input className="input" type="date" style={{ width: 145 }} value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} dir="ltr" />
          <input className="input" type="date" style={{ width: 145 }} value={customTo} onChange={(event) => setCustomTo(event.target.value)} dir="ltr" />
        </div>
      </div>

      {summary.loading && !stats ? <Loading /> : null}

      {stats ? (
        <div className="stat-grid">
          <Stat label={L('الزيارات', 'Visits')} value={number(stats.visits)} foot={`${number(stats.patients)} ${L('مريض مختلف', 'unique patients')}`} />
          <Stat label={L('المواعيد', 'Appointments')} value={number(stats.appointments)} foot={`${L('عدم حضور', 'no-show')} ${Math.round(noShowRate * 100)}%`} />
          <Stat tone="teal" label={L('المحصل', 'Collected')} value={money(stats.collected, settings.currency, lang)} foot={`${L('من', 'of')} ${money(stats.invoiced, settings.currency, lang)}`} icon={<IconWallet size={14} />} />
          <Stat label={L('مرضى جدد', 'New patients')} value={number(stats.new_patients)} foot={L('خلال الفترة', 'in this period')} icon={<IconUsers size={14} />} />
        </div>
      ) : null}

      <div className="grid-2-1">
        <Card>
          <CardHead
            title={L('الزيارات والإيراد يوميًا', 'Daily visits & revenue')}
            sub={`${number((perDay.data || []).reduce((sum, row) => sum + row.visits, 0))} ${L('زيارة', 'visits')} · ${money((perDay.data || []).reduce((sum, row) => sum + row.revenue, 0), settings.currency, lang)}`}
          />
          <div style={{ padding: '12px 18px 10px' }}>
            <AreaChart
              data={(perDay.data || []).map((row) => ({ label: row.day.slice(8), value: row.visits }))}
              height={190}
            />
            <div className="chart-legend" style={{ justifyContent: 'space-between', paddingTop: 6 }}>
              <span><span className="legend-dot" style={{ background: '#2456a6' }} />{L('زيارات', 'Visits')}</span>
              <span>{L('أعلى يوم', 'Peak')}: {Math.max(0, ...(perDay.data || []).map((row) => row.visits))}</span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title={L('الإيراد حسب الطبيب', 'Revenue by doctor')} sub={L('حسب الدفعات المحصلة', 'from collected payments')} />
          <div className="card-body" style={{ paddingTop: 8 }}>
            <BarList
              items={(byDoctor.data || []).map((row) => ({ label: row.doctor_name, value: row.revenue, color: row.color }))}
              formatValue={(value) => money(value, settings.currency, lang)}
            />
          </div>
        </Card>
      </div>

      <div className="grid-1-1">
        <Card>
          <CardHead title={L('أكثر التشخيصات', 'Most common diagnoses')} sub={L('خلال الفترة المحددة', 'in the selected period')} />
          <div className="card-body" style={{ paddingTop: 8 }}>
            <BarList
              items={(diagnoses.data || []).map((row) => ({ label: row.diagnosis, value: row.n }))}
              formatValue={(value) => `${value}`}
              emptyLabel={L('لا تشخيصات مسجلة', 'No diagnoses recorded')}
            />
          </div>
        </Card>

        <Card>
          <CardHead
            title={L('فواتير غير محصلة', 'Unpaid invoices')}
            sub={`${(unpaid.data || []).length} ${L('فاتورة', 'invoices')}`}
            actions={<Button size="sm" variant="ghost" icon={<IconDownload size={14} />} onClick={exportUnpaid}>{L('CSV', 'CSV')}</Button>}
          />
          <div className="table-wrap" style={{ maxHeight: 320 }}>
            <table className="table">
              <thead><tr><th>{L('الفاتورة', 'Invoice')}</th><th>{L('المريض', 'Patient')}</th><th>{L('العمر', 'Age')}</th><th style={{ textAlign: 'end' }}>{L('المتبقي', 'Due')}</th></tr></thead>
              <tbody>
                {(unpaid.data || []).map((row) => (
                  <tr key={row.id} onClick={() => navigate(`/invoices/${row.id}`)} style={{ cursor: 'pointer' }}>
                    <td className="mono">{row.number}</td>
                    <td><div className="strong small">{row.patient_name}</div><div className="tiny muted">{row.doctor_name || '—'}</div></td>
                    <td><Badge tone={row.age_days > 30 ? 'badge-red' : row.age_days > 14 ? 'badge-amber' : 'badge-muted'}>{row.age_days} {L('يوم', 'days')}</Badge></td>
                    <td style={{ textAlign: 'end' }} className="num strong">{money(row.total - row.paid, settings.currency, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!unpaid.data?.length ? <EmptyState title={L('لا فواتير متأخرة', 'No unpaid invoices')} /> : null}
          </div>
        </Card>
      </div>

      <Card>
        <CardHead title={L('ملخص الأطباء', 'Doctors summary')} sub={`${doctors.filter((doctor) => doctor.active).length} ${L('طبيب', 'doctors')}`} />
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{L('الطبيب', 'Doctor')}</th><th>{L('التخصص', 'Specialty')}</th><th style={{ textAlign: 'end' }}>{L('الزيارات', 'Visits')}</th><th style={{ textAlign: 'end' }}>{L('الإيراد', 'Revenue')}</th><th style={{ textAlign: 'end' }}>{L('مستحق', 'Outstanding')}</th></tr></thead>
            <tbody>
              {(byDoctor.data || []).map((row) => {
                const doctor = doctors.find((item) => item.id === row.id);
                return (
                  <tr key={row.id}>
                    <td className="strong">{row.doctor_name}</td>
                    <td className="small muted">{doctor ? (lang === 'ar' ? doctor.specialty_ar : doctor.specialty_en) : '—'}</td>
                    <td style={{ textAlign: 'end' }} className="num">{row.visits}</td>
                    <td style={{ textAlign: 'end' }} className="num">{money(row.revenue, settings.currency, lang)}</td>
                    <td className="num" style={{ textAlign: 'end', color: row.outstanding > 0 ? 'var(--red)' : 'var(--muted)' }}>{money(row.outstanding, settings.currency, lang)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
