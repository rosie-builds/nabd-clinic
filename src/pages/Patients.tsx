import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { ageLabel, formatDate, formatDateTime, money, number } from '../lib/format';
import { genderLabel, statusLabel, statusTone, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate, useRoute } from '../lib/router';
import {
  Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Field, IconButton, KeyValue, Loading,
  Modal, Pagination, Tabs, useToast,
} from '../components/ui';
import { VirtualTable } from '../components/VirtualTable';
import { IconAlert, IconCalendar, IconEdit, IconNote, IconPhone, IconPlus, IconSearch, IconTrash } from '../components/icons';
import type { Patient, PatientDetail } from '../lib/types';

const EMPTY_FORM = {
  name_ar: '', name_en: '', phone: '', phone_alt: '', gender: 'female', birth_date: '',
  national_id: '', address: '', allergies: '', chronic: '', notes: '',
};

export function PatientsPage() {
  const { L, lang } = useI18n();
  const { doctors, settings } = useStore();
  const route = useRoute();
  const toast = useToast();
  const [q, setQ] = useState(route.query.get('q') || '');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [sort, setSort] = useState('recent');
  const [editing, setEditing] = useState<Patient | 'new' | null>(null);
  const [removing, setRemoving] = useState<Patient | null>(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounced(q, 220);

  useEffect(() => { setPage(1); }, [debounced, doctorId, sort, pageSize]);

  const { data, loading, reload } = useAsync(
    () => api.patients.list({ q: debounced, page, pageSize, doctorId, sort }),
    [debounced, page, pageSize, doctorId, sort],
  );

  useEffect(() => {
    const incoming = route.query.get('q');
    if (incoming !== null && incoming !== q) setQ(incoming);
  }, [route.query]);

  async function removePatient() {
    if (!removing) return;
    setBusy(true);
    try {
      await api.patients.remove(removing.id);
      toast.push(L('تم حذف ملف المريض', 'Patient file deleted'), 'ok');
      setRemoving(null);
      reload();
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div className="row" style={{ gap: 8 }}>
          <div className="global-search" style={{ width: 320 }}>
            <IconSearch />
            <input value={q} placeholder={L('بحث بالاسم، الكود، أو الهاتف…', 'Search name, code or phone…')} onChange={(event) => setQ(event.target.value)} />
          </div>
          <select className="select" style={{ width: 190 }} value={doctorId ?? ''} onChange={(event) => setDoctorId(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{L('كل الأطباء', 'All doctors')}</option>
            {doctors.filter((doctor) => doctor.active).map((doctor) => (
              <option key={doctor.id} value={doctor.id}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</option>
            ))}
          </select>
          <select className="select" style={{ width: 160 }} value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="recent">{L('الأحدث إضافة', 'Newest')}</option>
            <option value="name">{L('الاسم أبجديًا', 'Name A-Z')}</option>
            <option value="visits">{L('الأكثر زيارة', 'Most visits')}</option>
          </select>
        </div>
        <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setEditing('new')}>{L('مريض جديد', 'New patient')}</Button>
      </div>

      <Card>
        <VirtualTable
          rows={data?.rows || []}
          loading={loading}
          rowKey={(row) => row.id}
          onRowClick={(row) => navigate(`/patients/${row.id}`)}
          emptyTitle={L('لا يوجد مرضى مطابقون', 'No matching patients')}
          emptyHint={L('جرّب بحثًا آخر أو أضف مريضًا جديدًا.', 'Try another search or add a patient.')}
          emptyAction={<Button variant="primary" size="sm" icon={<IconPlus size={14} />} onClick={() => setEditing('new')}>{L('مريض جديد', 'New patient')}</Button>}
          columns={[
            {
              key: 'patient', header: L('المريض', 'Patient'), width: 'minmax(220px, 2.2fr)',
              render: (row) => (
                <div className="person">
                  <Avatar name={row.name_ar} />
                  <div style={{ minWidth: 0 }}>
                    <div className="name truncate">{lang === 'ar' ? row.name_ar : row.name_en || row.name_ar}</div>
                    <div className="meta">{row.code} · {row.phone || '—'}</div>
                  </div>
                </div>
              ),
            },
            {
              key: 'age', header: L('العمر / النوع', 'Age / sex'), width: 'minmax(110px, 0.8fr)',
              render: (row) => <span className="small">{ageLabel(row.birth_date, lang)} · {genderLabel(row.gender, lang)}</span>,
            },
            {
              key: 'last', header: L('آخر زيارة', 'Last visit'), width: 'minmax(130px, 0.9fr)',
              render: (row) => row.last_visit_at
                ? <span className="small">{formatDate(row.last_visit_at, lang, { short: true })}</span>
                : <span className="small muted">{L('لم يزر بعد', 'No visits')}</span>,
            },
            { key: 'visits', header: L('الزيارات', 'Visits'), width: '90px', align: 'end', render: (row) => <span className="num">{row.visit_count}</span> },
            {
              key: 'balance', header: L('الرصيد', 'Balance'), width: '130px', align: 'end',
              render: (row) => row.balance > 0
                ? <span className="num" style={{ color: 'var(--red)', fontWeight: 600 }}>{money(row.balance, settings.currency, lang)}</span>
                : <span className="num muted">{money(0, settings.currency, lang)}</span>,
            },
            {
              key: 'allergies', header: L('حساسية', 'Allergies'), width: '130px',
              render: (row) => row.allergies ? <span className="badge badge-red">{row.allergies}</span> : <span className="muted small">—</span>,
            },
            {
              key: 'actions', header: '', width: '96px', align: 'end',
              render: (row) => (
                <div className="row" style={{ justifyContent: 'flex-end', gap: 2 }}>
                  <IconButton label="edit" onClick={(event) => { event.stopPropagation(); setEditing(row); }}><IconEdit size={15} /></IconButton>
                  <IconButton label="delete" onClick={(event) => { event.stopPropagation(); setRemoving(row); }}><IconTrash size={15} /></IconButton>
                </div>
              ),
            },
          ]}
        />
        {data ? (
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            pageSize={data.pageSize}
            onPage={setPage}
            onPageSize={setPageSize}
            label={(from, to, total) => `${L('عرض', 'Showing')} ${number(from)}–${number(to)} ${L('من', 'of')} ${number(total)}`}
            perPageLabel={L('لكل صفحة', 'Per page')}
          />
        ) : null}
      </Card>

      {editing ? (
        <PatientForm
          patient={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); toast.push(L('تم حفظ ملف المريض', 'Patient saved'), 'ok'); }}
        />
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={L('حذف ملف المريض؟', 'Delete patient file?')}
          message={L(`سيتم حذف ${removing.name_ar} مع كل زياراته ومواعيده وفواتيره.`, `This deletes ${removing.name_ar} with all visits, appointments and invoices.`)}
          confirmLabel={L('حذف نهائي', 'Delete')}
          cancelLabel={L('إلغاء', 'Cancel')}
          danger
          busy={busy}
          onConfirm={removePatient}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}

export function PatientForm({ patient, onClose, onSaved }: { patient: Patient | null; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState({ ...EMPTY_FORM, ...(patient || {}) });
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!String(form.name_ar).trim()) { toast.push(L('اسم المريض مطلوب', 'Patient name is required'), 'err'); return; }
    setBusy(true);
    try {
      if (patient) await api.patients.update(patient.id, form as any);
      else await api.patients.create(form as any);
      onSaved();
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={patient ? L('تعديل ملف المريض', 'Edit patient') : L('مريض جديد', 'New patient')}
      onClose={onClose}
      width="wide"
      footer={<><Button onClick={onClose}>{L('إلغاء', 'Cancel')}</Button><Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حفظ', 'Save')}</Button></>}
    >
      <div className="form-grid">
        <Field label={L('الاسم (عربي)', 'Name (Arabic)')}><input className="input" value={form.name_ar} onChange={(event) => set('name_ar', event.target.value)} placeholder="مريم عبد الرحمن" /></Field>
        <Field label={L('الاسم (إنجليزي)', 'Name (English)')}><input className="input" value={form.name_en} onChange={(event) => set('name_en', event.target.value)} placeholder="Mariam Abdelrahman" dir="ltr" /></Field>
        <Field label={L('الهاتف', 'Phone')}><input className="input" value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="01012345678" dir="ltr" /></Field>
        <Field label={L('هاتف بديل', 'Alternate phone')}><input className="input" value={form.phone_alt} onChange={(event) => set('phone_alt', event.target.value)} dir="ltr" /></Field>
        <Field label={L('النوع', 'Sex')}>
          <select className="select" value={form.gender} onChange={(event) => set('gender', event.target.value)}>
            <option value="female">{L('أنثى', 'Female')}</option>
            <option value="male">{L('ذكر', 'Male')}</option>
          </select>
        </Field>
        <Field label={L('تاريخ الميلاد', 'Date of birth')}><input className="input" type="date" value={form.birth_date || ''} onChange={(event) => set('birth_date', event.target.value)} dir="ltr" /></Field>
        <Field label={L('الرقم القومي', 'National ID')}><input className="input" value={form.national_id} onChange={(event) => set('national_id', event.target.value)} dir="ltr" /></Field>
        <Field label={L('العنوان', 'Address')}><input className="input" value={form.address} onChange={(event) => set('address', event.target.value)} /></Field>
        <Field label={L('الحساسية', 'Allergies')} hint={L('تفصل بينها فاصلة', 'comma separated')}><input className="input" value={form.allergies} onChange={(event) => set('allergies', event.target.value)} placeholder={L('بنسلين، أسبرين', 'penicillin, aspirin')} /></Field>
        <Field label={L('أمراض مزمنة', 'Chronic conditions')}><input className="input" value={form.chronic} onChange={(event) => set('chronic', event.target.value)} /></Field>
        <Field label={L('ملاحظات', 'Notes')} span><textarea className="textarea" value={form.notes} onChange={(event) => set('notes', event.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export function PatientPage({ id }: { id: number }) {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [editing, setEditing] = useState(false);
  const detail = useAsync<PatientDetail>(() => api.patients.get(id), [id]);
  const visits = useAsync(() => api.patients.visits(id, 50), [id]);
  const appointments = useAsync(() => api.patients.appointments(id, 50), [id]);
  const invoices = useAsync(() => api.patients.invoices(id, 50), [id]);

  if (detail.loading && !detail.data) return <Loading />;
  if (!detail.data) return <EmptyState title={L('المريض غير موجود', 'Patient not found')} action={<Button onClick={() => navigate('/patients')}>{L('عودة للمرضى', 'Back to patients')}</Button>} />;

  const { patient, stats } = detail.data;
  const allergies = patient.allergies ? patient.allergies.split(/[،,]/).map((item) => item.trim()).filter(Boolean) : [];
  const chronic = patient.chronic ? patient.chronic.split(/[،,]/).map((item) => item.trim()).filter(Boolean) : [];

  return (
    <div className="stack">
      <Card>
        <div className="profile-head">
          <Avatar name={patient.name_ar} size="lg" />
          <div className="grow">
            <div className="profile-name">{lang === 'ar' ? patient.name_ar : patient.name_en || patient.name_ar}</div>
            <div className="profile-meta">
              <span className="mono">{patient.code}</span>
              <span>·</span>
              <span>{patient.phone || '—'}</span>
              <span>·</span>
              <span>{genderLabel(patient.gender, lang)} · {ageLabel(patient.birth_date, lang)}</span>
              {patient.birth_date ? <><span>·</span><span>{L('مواليد', 'born')} {formatDate(patient.birth_date, lang)}</span></> : null}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              {allergies.map((item) => <span className="chip allergy" key={item}><IconAlert size={12} />{item}</span>)}
              {chronic.map((item) => <span className="chip" key={item}>{item}</span>)}
              {!allergies.length && !chronic.length ? <span className="small muted">{L('لا حساسية أو أمراض مزمنة مسجلة', 'No allergies or chronic conditions recorded')}</span> : null}
            </div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <Button icon={<IconPhone size={15} />} onClick={() => { window.location.href = `tel:${patient.phone}`; }}>{L('اتصال', 'Call')}</Button>
            <Button icon={<IconCalendar size={15} />} onClick={() => navigate(`/appointments?new=1&patient=${patient.id}`)}>{L('موعد', 'Appointment')}</Button>
            <Button variant="primary" icon={<IconNote size={15} />} onClick={() => navigate(`/visits/new?patient=${patient.id}`)}>{L('زيارة جديدة', 'New visit')}</Button>
            <IconButton label="edit" onClick={() => setEditing(true)}><IconEdit /></IconButton>
          </div>
        </div>
      </Card>

      <div className="stat-grid">
        <div className="stat"><div className="stat-label">{L('إجمالي الزيارات', 'Total visits')}</div><div className="stat-value num">{number(patient.visit_count)}</div><div className="stat-foot">{patient.last_visit_at ? `${L('آخر زيارة', 'Last')} ${formatDate(patient.last_visit_at, lang, { short: true })}` : L('لا زيارات', 'No visits')}</div></div>
        <div className="stat teal"><div className="stat-label">{L('إجمالي المدفوع', 'Lifetime paid')}</div><div className="stat-value num" style={{ fontSize: 24 }}>{money(stats.lifetime_paid, settings.currency, lang)}</div><div className="stat-foot">{stats.open_invoices} {L('فاتورة مفتوحة', 'open invoices')}</div></div>
        <div className="stat amber"><div className="stat-label">{L('رصيد مستحق', 'Balance due')}</div><div className="stat-value num" style={{ fontSize: 24 }}>{money(patient.balance, settings.currency, lang)}</div><div className="stat-foot">{L('غير محصل', 'outstanding')}</div></div>
        <div className="stat"><div className="stat-label">{L('الموعد القادم', 'Next appointment')}</div><div className="stat-value" style={{ fontSize: 19 }}>{stats.next_appointment ? formatDateTime(stats.next_appointment, lang) : L('لا يوجد', 'None')}</div><div className="stat-foot">{stats.upcoming} {L('موعد قادم', 'upcoming')}</div></div>
      </div>

      <Card>
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'overview', label: L('نظرة عامة', 'Overview') },
            { value: 'visits', label: `${L('الزيارات', 'Visits')} · ${patient.visit_count}` },
            { value: 'appointments', label: L('المواعيد', 'Appointments') },
            { value: 'invoices', label: L('الفواتير', 'Invoices') },
          ]}
        />
        {tab === 'overview' ? (
          <div className="grid-1-1" style={{ padding: 20 }}>
            <div className="stack" style={{ gap: 14 }}>
              <div>
                <div className="form-section-title">{L('بيانات التواصل', 'Contact details')}</div>
                <KeyValue items={[
                  { label: L('الهاتف', 'Phone'), value: patient.phone || '—' },
                  { label: L('هاتف بديل', 'Alt phone'), value: patient.phone_alt || '—' },
                  { label: L('العنوان', 'Address'), value: patient.address || '—' },
                  { label: L('الرقم القومي', 'National ID'), value: patient.national_id || '—' },
                  { label: L('تاريخ التسجيل', 'Registered'), value: formatDate(patient.created_at, lang) },
                ]} />
              </div>
              <div>
                <div className="form-section-title">{L('ملاحظات', 'Notes')}</div>
                <p className="small" style={{ color: 'var(--ink-2)' }}>{patient.notes || L('لا ملاحظات.', 'No notes.')}</p>
              </div>
            </div>
            <div>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <div className="form-section-title" style={{ margin: 0 }}>{L('آخر الزيارات', 'Recent visits')}</div>
                <Button size="sm" variant="ghost" onClick={() => setTab('visits')}>{L('الكل', 'All')}</Button>
              </div>
              <div className="timeline">
                {(visits.data || []).slice(0, 5).map((visit) => (
                  <div className="timeline-row" key={visit.id} style={{ paddingInline: 0, cursor: 'pointer' }} onClick={() => navigate(`/visits/${visit.id}`)}>
                    <div className="timeline-time">{formatDate(visit.visited_at, lang, { short: true })}</div>
                    <div className="timeline-main">
                      <div className="strong">{visit.diagnosis || visit.chief_complaint || L('زيارة', 'Visit')}</div>
                      <div className="tiny muted">{visit.doctor_name} · {visit.rx_count} {L('دواء', 'meds')}</div>
                    </div>
                    <span className="num small">{money(visit.fee, settings.currency, lang)}</span>
                  </div>
                ))}
                {!visits.data?.length ? <div className="small muted">{L('لا زيارات بعد', 'No visits yet')}</div> : null}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'visits' ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L('التاريخ', 'Date')}</th><th>{L('الطبيب', 'Doctor')}</th><th>{L('التشخيص', 'Diagnosis')}</th><th>{L('الأدوية', 'Meds')}</th><th style={{ textAlign: 'end' }}>{L('الرسوم', 'Fee')}</th></tr></thead>
              <tbody>
                {(visits.data || []).map((visit) => (
                  <tr key={visit.id} onClick={() => navigate(`/visits/${visit.id}`)} style={{ cursor: 'pointer' }}>
                    <td>{formatDateTime(visit.visited_at, lang)}</td>
                    <td>{visit.doctor_name}</td>
                    <td>{visit.diagnosis || '—'}</td>
                    <td>{visit.rx_count}</td>
                    <td style={{ textAlign: 'end' }} className="num">{money(visit.fee, settings.currency, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visits.data?.length ? <EmptyState title={L('لا زيارات', 'No visits')} /> : null}
          </div>
        ) : null}

        {tab === 'appointments' ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L('الموعد', 'When')}</th><th>{L('الطبيب', 'Doctor')}</th><th>{L('السبب', 'Reason')}</th><th>{L('الحالة', 'Status')}</th></tr></thead>
              <tbody>
                {(appointments.data || []).map((appointment) => (
                  <tr key={appointment.id}>
                    <td>{formatDateTime(appointment.starts_at, lang)}</td>
                    <td>{appointment.doctor_name}</td>
                    <td>{appointment.reason || '—'}</td>
                    <td><Badge tone={statusTone(appointment.status)} dot>{statusLabel(appointment.status, lang)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!appointments.data?.length ? <EmptyState title={L('لا مواعيد', 'No appointments')} /> : null}
          </div>
        ) : null}

        {tab === 'invoices' ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L('الفاتورة', 'Invoice')}</th><th>{L('التاريخ', 'Date')}</th><th>{L('الطبيب', 'Doctor')}</th><th style={{ textAlign: 'end' }}>{L('الإجمالي', 'Total')}</th><th style={{ textAlign: 'end' }}>{L('المدفوع', 'Paid')}</th><th>{L('الحالة', 'Status')}</th></tr></thead>
              <tbody>
                {(invoices.data || []).map((invoice) => (
                  <tr key={invoice.id} onClick={() => navigate(`/invoices/${invoice.id}`)} style={{ cursor: 'pointer' }}>
                    <td className="mono">{invoice.number}</td>
                    <td>{formatDate(invoice.issued_at, lang)}</td>
                    <td>{invoice.doctor_name || '—'}</td>
                    <td style={{ textAlign: 'end' }} className="num">{money(invoice.total, settings.currency, lang)}</td>
                    <td style={{ textAlign: 'end' }} className="num">{money(invoice.paid, settings.currency, lang)}</td>
                    <td><Badge tone={statusTone(invoice.status)}>{statusLabel(invoice.status, lang)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!invoices.data?.length ? <EmptyState title={L('لا فواتير', 'No invoices')} /> : null}
          </div>
        ) : null}
      </Card>

      {editing ? (
        <PatientForm
          patient={patient}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); detail.reload(); toast.push(L('تم حفظ التعديلات', 'Saved'), 'ok'); }}
        />
      ) : null}
    </div>
  );
}
