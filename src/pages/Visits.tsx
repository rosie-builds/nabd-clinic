import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { addDaysISO, ageLabel, formatDate, formatDateTime, formatTime, money, nowLocal, number, todayISO } from '../lib/format';
import { statusLabel, statusTone, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate, useRoute } from '../lib/router';
import {
  Avatar, Badge, Button, Card, CardHead, ConfirmDialog, EmptyState, Field, IconButton, KeyValue, Loading,
  Modal, Pagination, Toggle, useToast,
} from '../components/ui';
import { VirtualTable } from '../components/VirtualTable';
import { buildInvoiceHtml, buildPrescriptionHtml } from '../lib/print';
import { IconAlert, IconNote, IconPlus, IconPrint, IconReceipt, IconSearch, IconTrash, IconX } from '../components/icons';
import type { Patient, PrescriptionItem, Visit } from '../lib/types';

const COMMON_DIAGNOSES = [
  'ارتفاع ضغط الدم', 'السكري النوع الثاني', 'التهاب الحلق', 'التهاب المعدة', 'أنيميا نقص الحديد',
  'التهاب الأذن الوسطى', 'حب الشباب', 'التهاب المفاصل', 'القولون العصبي', 'متابعة حمل',
];
const COMMON_DRUGS = [
  'باراسيتامول 500 مجم', 'إيبوبروفين 400 مجم', 'أموكسيسيلين 500 مجم', 'أوميبرازول 20 مجم',
  'ميتفورمين 500 مجم', 'أملوديبين 5 مجم', 'لوراتادين 10 مجم', 'فيتامين د 50000 وحدة',
];
const FREQUENCIES = ['مرة يوميًا', 'مرتين يوميًا', '٣ مرات يوميًا', 'كل ٨ ساعات', 'عند اللزوم'];

export function VisitsPage() {
  const { L, lang } = useI18n();
  const { doctors, settings } = useStore();
  const [q, setQ] = useState('');
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [from, setFrom] = useState(addDaysISO(todayISO(), -30));
  const [to, setTo] = useState(todayISO());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const debounced = useDebounced(q, 220);

  useEffect(() => { setPage(1); }, [debounced, doctorId, from, to, pageSize]);

  const { data, loading } = useAsync(
    () => api.visits.list({ q: debounced, doctorId, from, to, page, pageSize }),
    [debounced, doctorId, from, to, page, pageSize],
  );

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div className="row wrap" style={{ gap: 8 }}>
          <div className="global-search" style={{ width: 280 }}>
            <IconSearch />
            <input value={q} placeholder={L('بحث بالمريض أو التشخيص…', 'Search patient or diagnosis…')} onChange={(event) => setQ(event.target.value)} />
          </div>
          <select className="select" style={{ width: 180 }} value={doctorId ?? ''} onChange={(event) => setDoctorId(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{L('كل الأطباء', 'All doctors')}</option>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</option>)}
          </select>
          <div className="row" style={{ gap: 6 }}>
            <input className="input" type="date" style={{ width: 145 }} value={from} onChange={(event) => setFrom(event.target.value)} dir="ltr" />
            <span className="muted small">{L('إلى', 'to')}</span>
            <input className="input" type="date" style={{ width: 145 }} value={to} onChange={(event) => setTo(event.target.value)} dir="ltr" />
          </div>
        </div>
        <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => navigate('/visits/new')}>{L('زيارة جديدة', 'New visit')}</Button>
      </div>

      <Card>
        <VirtualTable
          rows={data?.rows || []}
          loading={loading}
          rowKey={(row) => row.id}
          onRowClick={(row) => navigate(`/visits/${row.id}`)}
          emptyTitle={L('لا زيارات في هذه الفترة', 'No visits in this period')}
          emptyHint={L('وسّع نطاق التاريخ أو سجّل زيارة جديدة.', 'Widen the date range or record a visit.')}
          columns={[
            {
              key: 'patient', header: L('المريض', 'Patient'), width: 'minmax(200px, 1.6fr)',
              render: (row) => (
                <div className="person">
                  <Avatar name={row.patient_name} size="sm" />
                  <div style={{ minWidth: 0 }}>
                    <div className="name truncate">{row.patient_name}</div>
                    <div className="meta">{row.patient_code}</div>
                  </div>
                </div>
              ),
            },
            { key: 'doctor', header: L('الطبيب', 'Doctor'), width: 'minmax(140px, 1fr)', render: (row) => <span className="row" style={{ gap: 6 }}><span style={{ width: 7, height: 7, borderRadius: 99, background: row.doctor_color }} />{row.doctor_name}</span> },
            { key: 'when', header: L('التاريخ', 'Date'), width: 'minmax(150px, 1fr)', render: (row) => <span className="small">{formatDateTime(row.visited_at, lang)}</span> },
            { key: 'diagnosis', header: L('التشخيص', 'Diagnosis'), width: 'minmax(160px, 1.4fr)', render: (row) => row.diagnosis || <span className="muted small">{row.chief_complaint || '—'}</span> },
            { key: 'rx', header: L('الأدوية', 'Rx'), width: '80px', align: 'end', render: (row) => <span className="num">{row.rx_count}</span> },
            { key: 'fee', header: L('الرسوم', 'Fee'), width: '110px', align: 'end', render: (row) => <span className="num">{money(row.fee, settings.currency, lang)}</span> },
            { key: 'invoice', header: L('الفاتورة', 'Invoice'), width: '120px', render: (row) => row.invoice_status ? <Badge tone={statusTone(row.invoice_status)}>{statusLabel(row.invoice_status, lang)}</Badge> : <span className="muted small">—</span> },
          ]}
        />
        {data ? (
          <Pagination
            page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize}
            onPage={setPage} onPageSize={setPageSize}
            label={(start, end, total) => `${L('عرض', 'Showing')} ${number(start)}–${number(end)} ${L('من', 'of')} ${number(total)}`}
            perPageLabel={L('لكل صفحة', 'Per page')}
          />
        ) : null}
      </Card>
    </div>
  );
}

type PrescriptionDraft = PrescriptionItem & { key: string };

export function VisitNewPage() {
  const { L, lang } = useI18n();
  const { doctors, settings } = useStore();
  const route = useRoute();
  const toast = useToast();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [showResults, setShowResults] = useState(false);
  const debounced = useDebounced(query, 200);
  const [doctorId, setDoctorId] = useState(Number(route.query.get('doctor')) || doctors.find((doctor) => doctor.active)?.id || 0);
  const [visitedAt, setVisitedAt] = useState(nowLocal());
  const [complaint, setComplaint] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [vitals, setVitals] = useState({ bp: '', temp: '', pulse: '', weight: '' });
  const [fee, setFee] = useState(250);
  const [followUp, setFollowUp] = useState('');
  const [createInvoice, setCreateInvoice] = useState(true);
  const [items, setItems] = useState<Array<{ key: string; description: string; qty: number; unit_price: number }>>([]);
  const [rx, setRx] = useState<PrescriptionDraft[]>([{ key: 'r1', drug: '', dose: '', frequency: FREQUENCIES[0], duration_days: 5, instructions: '' }]);
  const [busy, setBusy] = useState(false);
  const appointmentId = route.query.get('appointment') ? Number(route.query.get('appointment')) : null;

  useEffect(() => {
    const patientId = route.query.get('patient');
    if (!patientId) return;
    api.patients.get(Number(patientId)).then((detail) => setPatient(detail.patient)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!debounced.trim()) { setResults([]); return; }
    let alive = true;
    api.patients.list({ q: debounced.trim(), page: 1, pageSize: 6 })
      .then((page) => { if (alive) setResults(page.rows); })
      .catch(() => {});
    return () => { alive = false; };
  }, [debounced]);

  useEffect(() => {
    if (!createInvoice) return;
    setItems((current) => {
      if (current.length === 0) return [{ key: 'i1', description: L('كشف استشاري', 'Consultation'), qty: 1, unit_price: fee }];
      if (current.length === 1 && current[0].key === 'i1') return [{ ...current[0], unit_price: fee }];
      return current;
    });
  }, [fee, createInvoice]);

  const subtotal = items.reduce((sum, item) => sum + item.qty * item.unit_price, 0);
  const tax = (subtotal * (settings.tax_rate || 0)) / 100;
  const total = subtotal + tax;

  function addRx() {
    setRx((current) => [...current, { key: `r${Date.now()}`, drug: '', dose: '', frequency: FREQUENCIES[0], duration_days: 5, instructions: '' }]);
  }
  function updateRx(key: string, patch: Partial<PrescriptionDraft>) {
    setRx((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  async function save() {
    if (!patient) { toast.push(L('اختر المريض', 'Pick a patient'), 'err'); return; }
    if (!doctorId) { toast.push(L('اختر الطبيب', 'Pick a doctor'), 'err'); return; }
    setBusy(true);
    try {
      const visit = await api.visits.create({
        patient_id: patient.id,
        doctor_id: doctorId,
        appointment_id: appointmentId,
        visited_at: visitedAt,
        chief_complaint: complaint,
        diagnosis,
        notes,
        vitals,
        fee,
        follow_up_date: followUp || null,
        prescription: rx.filter((item) => item.drug.trim()).map(({ key, ...rest }) => rest),
        create_invoice: createInvoice,
        invoice_items: createInvoice ? items.map(({ key, ...rest }) => rest) : undefined,
      });
      toast.push(L('تم حفظ الزيارة', 'Visit saved'), 'ok');
      navigate(`/visits/${visit.id}`);
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <h2 style={{ fontSize: 22 }}>{L('تسجيل زيارة', 'Record a visit')}</h2>
          <p className="muted small">{L('الشكوى، التشخيص، الروشتة والفاتورة في خطوة واحدة.', 'Complaint, diagnosis, prescription and invoice in one step.')}</p>
        </div>
        <div className="row">
          <Button onClick={() => navigate('/visits')}>{L('إلغاء', 'Cancel')}</Button>
          <Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حفظ الزيارة', 'Save visit')}</Button>
        </div>
      </div>

      <div className="grid-2-1">
        <div className="stack">
          <Card>
            <CardHead title={L('بيانات الزيارة', 'Visit details')} />
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid">
                <Field label={L('المريض', 'Patient')} span>
                  {patient ? (
                    <div className="row" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }}>
                      <Avatar name={patient.name_ar} size="sm" />
                      <div className="grow">
                        <div className="strong small">{patient.name_ar}</div>
                        <div className="tiny muted">{patient.code} · {ageLabel(patient.birth_date, lang)} {patient.allergies ? `· ${L('حساسية', 'allergy')}: ${patient.allergies}` : ''}</div>
                      </div>
                      <button className="icon-btn" onClick={() => setPatient(null)} aria-label="clear"><IconX size={15} /></button>
                    </div>
                  ) : (
                    <div style={{ position: 'relative' }}>
                      <div className="global-search" style={{ width: '100%' }}>
                        <IconSearch />
                        <input autoFocus value={query} placeholder={L('ابحث عن المريض…', 'Search patient…')} onChange={(event) => { setQuery(event.target.value); setShowResults(true); }} onFocus={() => setShowResults(true)} />
                      </div>
                      {showResults && query.trim() ? (
                        <div className="search-pop" style={{ position: 'absolute', top: 42 }}>
                          {results.length ? results.map((row) => (
                            <button key={row.id} type="button" onMouseDown={() => { setPatient(row); setShowResults(false); setQuery(''); }}>
                              <Avatar name={row.name_ar} size="sm" />
                              <span className="grow" style={{ textAlign: 'start' }}>
                                <span className="strong small" style={{ display: 'block' }}>{row.name_ar}</span>
                                <span className="tiny muted">{row.code} · {row.phone}</span>
                              </span>
                            </button>
                          )) : <div className="small muted" style={{ padding: '10px 12px' }}>{L('لا نتائج', 'No results')}</div>}
                        </div>
                      ) : null}
                    </div>
                  )}
                </Field>
                <Field label={L('الطبيب', 'Doctor')}>
                  <select className="select" value={doctorId} onChange={(event) => setDoctorId(Number(event.target.value))}>
                    {doctors.filter((doctor) => doctor.active).map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name_ar}</option>)}
                  </select>
                </Field>
                <Field label={L('وقت الزيارة', 'Visit time')}><input className="input" type="datetime-local" value={visitedAt} onChange={(event) => setVisitedAt(event.target.value)} dir="ltr" /></Field>
                <Field label={L('الشكوى', 'Chief complaint')} span><textarea className="textarea" style={{ minHeight: 64 }} value={complaint} onChange={(event) => setComplaint(event.target.value)} placeholder={L('صداع ودوخة منذ ثلاثة أيام…', 'Headache and dizziness for three days…')} /></Field>
                <Field label={L('التشخيص', 'Diagnosis')} span>
                  <input className="input" list="diagnoses" value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} placeholder={L('ارتفاع ضغط الدم', 'Hypertension')} />
                  <datalist id="diagnoses">{COMMON_DIAGNOSES.map((item) => <option key={item} value={item} />)}</datalist>
                </Field>
              </div>

              <div>
                <div className="form-section-title">{L('العلامات الحيوية', 'Vitals')}</div>
                <div className="form-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                  <Field label={L('الضغط', 'BP')}><input className="input" value={vitals.bp} onChange={(event) => setVitals({ ...vitals, bp: event.target.value })} placeholder="120/80" dir="ltr" /></Field>
                  <Field label={L('الحرارة', 'Temp')}><input className="input" value={vitals.temp} onChange={(event) => setVitals({ ...vitals, temp: event.target.value })} placeholder="37.0" dir="ltr" /></Field>
                  <Field label={L('النبض', 'Pulse')}><input className="input" value={vitals.pulse} onChange={(event) => setVitals({ ...vitals, pulse: event.target.value })} placeholder="78" dir="ltr" /></Field>
                  <Field label={L('الوزن', 'Weight')}><input className="input" value={vitals.weight} onChange={(event) => setVitals({ ...vitals, weight: event.target.value })} placeholder="72" dir="ltr" /></Field>
                </div>
              </div>

              <Field label={L('ملاحظات', 'Notes')}><textarea className="textarea" style={{ minHeight: 64 }} value={notes} onChange={(event) => setNotes(event.target.value)} /></Field>
            </div>
          </Card>

          <Card>
            <CardHead
              title={L('الروشتة', 'Prescription')}
              sub={`${rx.filter((item) => item.drug.trim()).length} ${L('دواء', 'medications')}`}
              actions={<Button size="sm" icon={<IconPlus size={14} />} onClick={addRx}>{L('إضافة دواء', 'Add medication')}</Button>}
            />
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rx.map((item, index) => (
                <div key={item.key} className="rx-editor" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) 90px 130px 80px minmax(0,1.4fr) 34px', gap: 8, alignItems: 'end' }}>
                  <Field label={index === 0 ? L('الدواء', 'Medication') : undefined}>
                    <input className="input" list="drugs" value={item.drug} onChange={(event) => updateRx(item.key, { drug: event.target.value })} placeholder={L('اسم الدواء', 'Drug name')} />
                  </Field>
                  <Field label={index === 0 ? L('الجرعة', 'Dose') : undefined}>
                    <input className="input" value={item.dose} onChange={(event) => updateRx(item.key, { dose: event.target.value })} placeholder={L('قرص', 'tablet')} />
                  </Field>
                  <Field label={index === 0 ? L('التكرار', 'Frequency') : undefined}>
                    <select className="select" value={item.frequency} onChange={(event) => updateRx(item.key, { frequency: event.target.value })}>
                      {FREQUENCIES.map((frequency) => <option key={frequency} value={frequency}>{frequency}</option>)}
                    </select>
                  </Field>
                  <Field label={index === 0 ? L('أيام', 'Days') : undefined}>
                    <input className="input" type="number" min={0} max={90} value={item.duration_days} onChange={(event) => updateRx(item.key, { duration_days: Number(event.target.value) })} dir="ltr" />
                  </Field>
                  <Field label={index === 0 ? L('ملاحظات', 'Notes') : undefined}>
                    <input className="input" value={item.instructions} onChange={(event) => updateRx(item.key, { instructions: event.target.value })} placeholder={L('بعد الأكل', 'after food')} />
                  </Field>
                  <IconButton label="remove" onClick={() => setRx((current) => current.filter((row) => row.key !== item.key))}><IconTrash size={15} /></IconButton>
                </div>
              ))}
              <datalist id="drugs">{COMMON_DRUGS.map((drug) => <option key={drug} value={drug} />)}</datalist>
            </div>
          </Card>

          <Card>
            <CardHead
              title={L('الفاتورة', 'Invoice')}
              actions={<Toggle checked={createInvoice} onChange={setCreateInvoice} label={L('إنشاء فاتورة مع الزيارة', 'Create invoice with the visit')} />}
            />
            {createInvoice ? (
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {items.map((item) => (
                  <div key={item.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 80px 120px 34px', gap: 8, alignItems: 'end' }}>
                    <Field label={L('البيان', 'Description')}><input className="input" value={item.description} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, description: event.target.value } : row))} /></Field>
                    <Field label={L('الكمية', 'Qty')}><input className="input" type="number" min={1} value={item.qty} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, qty: Number(event.target.value) } : row))} dir="ltr" /></Field>
                    <Field label={L('السعر', 'Price')}><input className="input" type="number" min={0} value={item.unit_price} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, unit_price: Number(event.target.value) } : row))} dir="ltr" /></Field>
                    <IconButton label="remove" onClick={() => setItems((current) => current.filter((row) => row.key !== item.key))}><IconTrash size={15} /></IconButton>
                  </div>
                ))}
                <Button size="sm" variant="ghost" icon={<IconPlus size={14} />} onClick={() => setItems((current) => [...current, { key: `i${Date.now()}`, description: '', qty: 1, unit_price: 0 }])}>
                  {L('إضافة بند', 'Add line')}
                </Button>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="stack">
          <Card className="card-pad">
            <div className="form-section-title">{L('ملخص الزيارة', 'Visit summary')}</div>
            <div className="stack" style={{ gap: 10, marginTop: 10 }}>
              <Field label={L('رسوم الكشف', 'Consultation fee')}><input className="input" type="number" min={0} value={fee} onChange={(event) => setFee(Number(event.target.value))} dir="ltr" /></Field>
              <Field label={L('موعد المتابعة', 'Follow-up date')}><input className="input" type="date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} dir="ltr" /></Field>
              <div className="divider" />
              <div className="row-between small"><span className="muted">{L('المجموع', 'Subtotal')}</span><span className="num strong">{money(subtotal, settings.currency, lang)}</span></div>
              {settings.tax_rate ? <div className="row-between small"><span className="muted">{L('ضريبة', 'Tax')} ({settings.tax_rate}%)</span><span className="num">{money(tax, settings.currency, lang)}</span></div> : null}
              <div className="row-between"><span className="strong">{L('الإجمالي', 'Total')}</span><span className="num strong" style={{ fontSize: 18 }}>{money(total, settings.currency, lang)}</span></div>
              <Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حفظ الزيارة', 'Save visit')}</Button>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="form-section-title">{L('تنبيهات المريض', 'Patient alerts')}</div>
            {patient ? (
              <div className="stack" style={{ gap: 8, marginTop: 10 }}>
                {patient.allergies ? <div className="chip allergy"><IconAlert size={13} />{patient.allergies}</div> : <div className="small muted">{L('لا حساسية مسجلة', 'No allergies recorded')}</div>}
                {patient.chronic ? <div className="chip">{patient.chronic}</div> : null}
                <div className="small muted">{L('زيارات سابقة', 'Previous visits')}: {patient.visit_count}</div>
              </div>
            ) : <div className="small muted">{L('اختر المريض لعرض التنبيهات.', 'Pick a patient to see alerts.')}</div>}
          </Card>
        </div>
      </div>
    </div>
  );
}

export function VisitDetailPage({ id }: { id: number }) {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const toast = useToast();
  const { data: visit, loading, reload } = useAsync<Visit>(() => api.visits.get(id), [id]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !visit) return <Loading />;
  if (!visit) return <EmptyState title={L('الزيارة غير موجودة', 'Visit not found')} action={<Button onClick={() => navigate('/visits')}>{L('عودة', 'Back')}</Button>} />;

  async function printPrescription() {
    if (!visit) return;
    try {
      await api.print.html({ html: buildPrescriptionHtml(visit, settings, lang) });
    } catch (error: any) {
      toast.push(error.message, 'err');
    }
  }

  async function printInvoice() {
    if (!visit?.invoice) return;
    try {
      await api.print.html({ html: buildInvoiceHtml(visit.invoice, settings, lang) });
    } catch (error: any) {
      toast.push(error.message, 'err');
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.visits.remove(id);
      navigate('/visits');
      toast.push(L('تم حذف الزيارة', 'Visit deleted'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  const vitals = typeof visit.vitals === 'string' ? {} : visit.vitals || {};

  return (
    <div className="stack">
      <Card>
        <div className="profile-head">
          <Avatar name={visit.patient_name} size="lg" />
          <div className="grow">
            <div className="profile-name">{visit.patient_name}</div>
            <div className="profile-meta">
              <span className="mono">{visit.patient_code}</span><span>·</span>
              <span>{formatDate(visit.visited_at, lang, { weekday: true })} · {formatTime(visit.visited_at, lang)}</span><span>·</span>
              <span>{visit.doctor_name}</span>
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <Badge tone="badge-blue">{visit.diagnosis || L('بدون تشخيص', 'No diagnosis')}</Badge>
              {visit.patient_allergies ? <span className="chip allergy"><IconAlert size={12} />{visit.patient_allergies}</span> : null}
              {visit.invoice ? <Badge tone={statusTone(visit.invoice.status)}>{visit.invoice.number} · {statusLabel(visit.invoice.status, lang)}</Badge> : null}
            </div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <Button icon={<IconPrint size={15} />} onClick={printPrescription}>{L('طباعة الروشتة', 'Print prescription')}</Button>
            {visit.invoice ? <Button icon={<IconReceipt size={15} />} onClick={printInvoice}>{L('طباعة الفاتورة', 'Print invoice')}</Button> : null}
            {visit.invoice ? <Button onClick={() => navigate(`/invoices/${visit.invoice!.id}`)}>{L('الفاتورة', 'Invoice')}</Button> : null}
            <Button onClick={() => navigate(`/patients/${visit.patient_id}`)}>{L('ملف المريض', 'Patient file')}</Button>
            <IconButton label="delete" onClick={() => setConfirmDelete(true)}><IconTrash /></IconButton>
          </div>
        </div>
      </Card>

      <div className="grid-2-1">
        <div className="stack">
          <Card>
            <CardHead title={L('ملخص الزيارة', 'Visit summary')} sub={formatDateTime(visit.visited_at, lang)} />
            <div className="card-body stack" style={{ gap: 14 }}>
              <div>
                <div className="form-section-title">{L('الشكوى', 'Chief complaint')}</div>
                <p className="small">{visit.chief_complaint || '—'}</p>
              </div>
              <div>
                <div className="form-section-title">{L('التشخيص', 'Diagnosis')}</div>
                <p className="strong">{visit.diagnosis || '—'}</p>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                {vitals.bp ? <span className="chip">{L('الضغط', 'BP')} {vitals.bp}</span> : null}
                {vitals.temp ? <span className="chip">{L('الحرارة', 'Temp')} {vitals.temp}</span> : null}
                {vitals.pulse ? <span className="chip">{L('النبض', 'Pulse')} {vitals.pulse}</span> : null}
                {vitals.weight ? <span className="chip">{L('الوزن', 'Weight')} {vitals.weight}</span> : null}
              </div>
              {visit.notes ? <div><div className="form-section-title">{L('ملاحظات', 'Notes')}</div><p className="small">{visit.notes}</p></div> : null}
              <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <div>
                  <div className="tiny muted">{L('الرسوم', 'Fee')}</div>
                  <div className="strong num" style={{ fontSize: 18 }}>{money(visit.fee, settings.currency, lang)}</div>
                </div>
                <div>
                  <div className="tiny muted">{L('موعد المتابعة', 'Follow-up')}</div>
                  <div className="strong">{visit.follow_up_date ? formatDate(visit.follow_up_date, lang) : '—'}</div>
                </div>
                <div>
                  <div className="tiny muted">{L('الأدوية', 'Medications')}</div>
                  <div className="strong num">{visit.prescription?.length || 0}</div>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={L('الروشتة', 'Prescription')} actions={<Button size="sm" variant="ghost" icon={<IconPrint size={14} />} onClick={printPrescription}>{L('طباعة', 'Print')}</Button>} />
            <div className="card-body">
              {(visit.prescription || []).length ? (
                <div className="stack" style={{ gap: 0 }}>
                  {visit.prescription!.map((item, index) => (
                    <div className="rx-line" key={item.id || index} style={{ display: 'flex', gap: 10 }}>
                      <span className="n">{index + 1}</span>
                      <div className="grow">
                        <div className="drug">{item.drug}</div>
                        <div className="tiny muted">{item.dose} · {item.frequency} · {item.duration_days} {L('يوم', 'days')} {item.instructions ? `· ${item.instructions}` : ''}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title={L('لا أدوية في هذه الزيارة', 'No medications')} />}
            </div>
          </Card>
        </div>

        <PrescriptionPreview visit={visit} />
      </div>

      {confirmDelete ? (
        <ConfirmDialog
          title={L('حذف الزيارة؟', 'Delete visit?')}
          message={L('سيتم حذف الزيارة والروشتة المرتبطة بها. الفاتورة تبقى في السجلات.', 'The visit and its prescription are deleted. The invoice stays in the records.')}
          confirmLabel={L('حذف', 'Delete')}
          cancelLabel={L('إلغاء', 'Cancel')}
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
    </div>
  );
}

function PrescriptionPreview({ visit }: { visit: Visit }) {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const clinic = lang === 'ar' ? settings.clinic_name_ar : settings.clinic_name_en;
  return (
    <div className="paper">
      <div className="paper-head">
        <div className="paper-clinic">
          <div className="brand-mark" style={{ width: 38, height: 38 }}><IconNote size={18} /></div>
          <div>
            <div className="paper-title" style={{ fontSize: 20 }}>{clinic}</div>
            <div className="paper-sub">{settings.clinic_phone}</div>
          </div>
        </div>
        <div style={{ textAlign: 'end' }}>
          <div className="paper-title" style={{ fontSize: 17, color: 'var(--brand)' }}>{L('روشتة طبية', 'Prescription')}</div>
          <div className="paper-sub">{visit.doctor_name}</div>
        </div>
      </div>
      <div className="row-between" style={{ marginBottom: 14 }}>
        <div>
          <div className="tiny muted">{L('المريض', 'Patient')}</div>
          <div className="strong">{visit.patient_name}</div>
          <div className="tiny muted">{visit.patient_code} · {ageLabel(visit.patient_birth_date, lang)}</div>
        </div>
        <div style={{ textAlign: 'end' }}>
          <div className="tiny muted">{L('التاريخ', 'Date')}</div>
          <div className="small strong">{formatDate(visit.visited_at, lang)}</div>
        </div>
      </div>
      <div className="rx-symbol">℞</div>
      {(visit.prescription || []).map((item, index) => (
        <div className="rx-line" key={index}>
          <span className="n">{index + 1}</span>
          <div>
            <div className="drug">{item.drug}</div>
            <div className="tiny muted">{item.dose} · {item.frequency} · {item.duration_days} {L('يوم', 'days')}</div>
          </div>
        </div>
      ))}
      <div className="paper-foot">
        <span>{lang === 'ar' ? settings.invoice_footer_ar : settings.invoice_footer_en}</span>
        <span>{formatDate(visit.visited_at, lang)}</span>
      </div>
    </div>
  );
}
