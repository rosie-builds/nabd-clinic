import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { addDaysISO, formatDate, formatDateTime, money, nowLocal, number, todayISO } from '../lib/format';
import { methodLabel, statusLabel, statusTone, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate, useRoute } from '../lib/router';
import {
  Avatar, Badge, Button, Card, CardHead, ConfirmDialog, EmptyState, Field, IconButton, Loading,
  Modal, Pagination, PillTabs, Stat, useToast,
} from '../components/ui';
import { VirtualTable } from '../components/VirtualTable';
import { buildInvoiceHtml } from '../lib/print';
import { IconPlus, IconPrint, IconReceipt, IconSearch, IconTrash, IconWallet, IconX } from '../components/icons';
import type { Invoice, Patient } from '../lib/types';

export function InvoicesPage() {
  const { L, lang } = useI18n();
  const { settings, doctors } = useStore();
  const route = useRoute();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'unpaid' | 'partial' | 'paid'>((route.query.get('status') as any) || 'all');
  const [from, setFrom] = useState(addDaysISO(todayISO(), -30));
  const [to, setTo] = useState(todayISO());
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [creating, setCreating] = useState(false);
  const debounced = useDebounced(q, 220);

  useEffect(() => { setPage(1); }, [debounced, status, from, to, doctorId, pageSize]);

  const { data, loading, reload } = useAsync(
    () => api.invoices.list({ q: debounced, status: status === 'all' ? '' : status, from, to, doctorId, page, pageSize }),
    [debounced, status, from, to, doctorId, page, pageSize],
  );

  const totals = data?.totals || { total: 0, paid: 0 };

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div className="row wrap" style={{ gap: 8 }}>
          <div className="global-search" style={{ width: 260 }}>
            <IconSearch />
            <input value={q} placeholder={L('بحث برقم الفاتورة أو المريض…', 'Search invoice or patient…')} onChange={(event) => setQ(event.target.value)} />
          </div>
          <input className="input" type="date" style={{ width: 145 }} value={from} onChange={(event) => setFrom(event.target.value)} dir="ltr" />
          <span className="muted small">{L('إلى', 'to')}</span>
          <input className="input" type="date" style={{ width: 145 }} value={to} onChange={(event) => setTo(event.target.value)} dir="ltr" />
          <select className="select" style={{ width: 180 }} value={doctorId ?? ''} onChange={(event) => setDoctorId(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{L('كل الأطباء', 'All doctors')}</option>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</option>)}
          </select>
        </div>
        <div className="row">
          <Button icon={<IconWallet size={15} />} onClick={() => navigate('/invoices/cash')}>{L('كاش اليوم', "Today's cash")}</Button>
          <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setCreating(true)}>{L('فاتورة جديدة', 'New invoice')}</Button>
        </div>
      </div>

      <PillTabs
        value={status}
        onChange={(next) => setStatus(next)}
        options={[
          { value: 'all', label: L('الكل', 'All') },
          { value: 'unpaid', label: L('غير مدفوعة', 'Unpaid') },
          { value: 'partial', label: L('جزئية', 'Partial') },
          { value: 'paid', label: L('مدفوعة', 'Paid') },
        ]}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <Stat label={L('إجمالي الفواتير', 'Invoiced')} value={money(totals.total, settings.currency, lang)} foot={`${number(data?.total || 0)} ${L('فاتورة', 'invoices')}`} icon={<IconReceipt size={14} />} />
        <Stat tone="teal" label={L('المحصل', 'Collected')} value={money(totals.paid, settings.currency, lang)} foot={`${Math.round((totals.paid / (totals.total || 1)) * 100)}% ${L('من الإجمالي', 'of total')}`} icon={<IconWallet size={14} />} />
        <Stat tone="amber" label={L('المتبقي', 'Outstanding')} value={money(Math.max(totals.total - totals.paid, 0), settings.currency, lang)} foot={L('تحت التحصيل', 'to collect')} icon={<IconReceipt size={14} />} />
      </div>

      <Card>
        <VirtualTable
          rows={data?.rows || []}
          loading={loading}
          rowKey={(row) => row.id}
          onRowClick={(row) => navigate(`/invoices/${row.id}`)}
          emptyTitle={L('لا فواتير في هذه الفترة', 'No invoices in this period')}
          columns={[
            { key: 'number', header: L('الفاتورة', 'Invoice'), width: 'minmax(120px, 0.8fr)', render: (row) => <span className="mono">{row.number}</span> },
            {
              key: 'patient', header: L('المريض', 'Patient'), width: 'minmax(180px, 1.5fr)',
              render: (row) => <div className="person"><Avatar name={row.patient_name} size="sm" /><div><div className="name">{row.patient_name}</div><div className="meta">{row.patient_code}</div></div></div>,
            },
            { key: 'doctor', header: L('الطبيب', 'Doctor'), width: 'minmax(130px, 1fr)', render: (row) => <span className="small">{row.doctor_name || '—'}</span> },
            { key: 'date', header: L('التاريخ', 'Date'), width: 'minmax(120px, 0.9fr)', render: (row) => <span className="small">{formatDate(row.issued_at, lang)}</span> },
            { key: 'total', header: L('الإجمالي', 'Total'), width: '120px', align: 'end', render: (row) => <span className="num strong">{money(row.total, settings.currency, lang)}</span> },
            { key: 'paid', header: L('المدفوع', 'Paid'), width: '120px', align: 'end', render: (row) => <span className="num">{money(row.paid, settings.currency, lang)}</span> },
            { key: 'status', header: L('الحالة', 'Status'), width: '120px', render: (row) => <Badge tone={statusTone(row.status)} dot>{statusLabel(row.status, lang)}</Badge> },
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

      {creating ? <InvoiceForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); toast.push(L('تم إنشاء الفاتورة', 'Invoice created'), 'ok'); }} /> : null}
    </div>
  );
}

function InvoiceForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { L, lang } = useI18n();
  const { doctors, settings } = useStore();
  const toast = useToast();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [showResults, setShowResults] = useState(false);
  const debounced = useDebounced(query, 200);
  const [doctorId, setDoctorId] = useState<number>(doctors.find((doctor) => doctor.active)?.id || 0);
  const [items, setItems] = useState([{ key: 'i1', description: '', qty: 1, unit_price: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(settings.tax_rate || 0);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!debounced.trim()) { setResults([]); return; }
    let alive = true;
    api.patients.list({ q: debounced.trim(), page: 1, pageSize: 6 }).then((page) => { if (alive) setResults(page.rows); }).catch(() => {});
    return () => { alive = false; };
  }, [debounced]);

  const subtotal = items.reduce((sum, item) => sum + item.qty * item.unit_price, 0);
  const tax = Math.max(subtotal - discount, 0) * taxRate / 100;
  const total = Math.max(subtotal - discount, 0) + tax;

  async function save() {
    if (!patient) { toast.push(L('اختر المريض', 'Pick a patient'), 'err'); return; }
    if (!items.some((item) => item.description.trim() && item.unit_price > 0)) { toast.push(L('أضف بندًا واحدًا على الأقل', 'Add at least one line'), 'err'); return; }
    setBusy(true);
    try {
      await api.invoices.create({
        patient_id: patient.id,
        doctor_id: doctorId || null,
        discount,
        tax_rate: taxRate,
        notes,
        items: items.filter((item) => item.description.trim()).map(({ key, ...rest }) => rest),
      });
      onSaved();
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={L('فاتورة جديدة', 'New invoice')}
      onClose={onClose}
      width="wide"
      footer={<><Button onClick={onClose}>{L('إلغاء', 'Cancel')}</Button><Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('إنشاء الفاتورة', 'Create invoice')}</Button></>}
    >
      <div className="form-grid">
        <Field label={L('المريض', 'Patient')} span>
          {patient ? (
            <div className="row" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }}>
              <Avatar name={patient.name_ar} size="sm" />
              <div className="grow"><div className="strong small">{patient.name_ar}</div><div className="tiny muted">{patient.code} · {patient.phone}</div></div>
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
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name_ar}</option>)}
          </select>
        </Field>
        <Field label={L('نسبة الضريبة %', 'Tax rate %')}><input className="input" type="number" min={0} max={100} value={taxRate} onChange={(event) => setTaxRate(Number(event.target.value))} dir="ltr" /></Field>
        <Field label={L('خصم', 'Discount')}><input className="input" type="number" min={0} value={discount} onChange={(event) => setDiscount(Number(event.target.value))} dir="ltr" /></Field>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="form-section-title">{L('بنود الفاتورة', 'Invoice lines')}</div>
        {items.map((item) => (
          <div key={item.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 80px 120px 34px', gap: 8, alignItems: 'end' }}>
            <Field><input className="input" placeholder={L('البيان', 'Description')} value={item.description} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, description: event.target.value } : row))} /></Field>
            <Field><input className="input" type="number" min={1} value={item.qty} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, qty: Number(event.target.value) } : row))} dir="ltr" /></Field>
            <Field><input className="input" type="number" min={0} value={item.unit_price} onChange={(event) => setItems((current) => current.map((row) => row.key === item.key ? { ...row, unit_price: Number(event.target.value) } : row))} dir="ltr" /></Field>
            <IconButton label="remove" onClick={() => setItems((current) => current.filter((row) => row.key !== item.key))}><IconTrash size={15} /></IconButton>
          </div>
        ))}
        <div className="row-between">
          <Button size="sm" variant="ghost" icon={<IconPlus size={14} />} onClick={() => setItems((current) => [...current, { key: `i${Date.now()}`, description: '', qty: 1, unit_price: 0 }])}>{L('إضافة بند', 'Add line')}</Button>
          <div className="row" style={{ gap: 16 }}>
            <span className="small muted">{L('المجموع', 'Subtotal')}: <span className="num strong" style={{ color: 'var(--ink)' }}>{money(subtotal, settings.currency, lang)}</span></span>
            <span className="small muted">{L('الإجمالي', 'Total')}: <span className="num strong" style={{ color: 'var(--ink)' }}>{money(total, settings.currency, lang)}</span></span>
          </div>
        </div>
        <Field label={L('ملاحظات', 'Notes')}><input className="input" value={notes} onChange={(event) => setNotes(event.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export function InvoiceDetailPage({ id }: { id: number }) {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const toast = useToast();
  const { data: invoice, loading, reload } = useAsync<Invoice>(() => api.invoices.get(id), [id]);
  const [payAmount, setPayAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (invoice) setPayAmount(String(Math.max(invoice.total - invoice.paid, 0)));
  }, [invoice?.id, invoice?.paid, invoice?.total]);

  if (loading && !invoice) return <Loading />;
  if (!invoice) return <EmptyState title={L('الفاتورة غير موجودة', 'Invoice not found')} action={<Button onClick={() => navigate('/invoices')}>{L('عودة', 'Back')}</Button>} />;

  const remaining = Math.max(invoice.total - invoice.paid, 0);

  async function addPayment() {
    const amount = Number(payAmount);
    if (!amount || amount <= 0) { toast.push(L('أدخل مبلغًا صحيحًا', 'Enter a valid amount'), 'err'); return; }
    setBusy(true);
    try {
      await api.invoices.addPayment(id, { amount, method, paid_at: nowLocal() });
      toast.push(L('تم تسجيل الدفعة', 'Payment recorded'), 'ok');
      reload();
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function removePayment(paymentId: number) {
    setBusy(true);
    try {
      await api.invoices.removePayment(paymentId);
      reload();
      toast.push(L('تم حذف الدفعة', 'Payment removed'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function print() {
    try { await api.print.html({ html: buildInvoiceHtml(invoice!, settings, lang) }); }
    catch (error: any) { toast.push(error.message, 'err'); }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.invoices.remove(id);
      navigate('/invoices');
      toast.push(L('تم حذف الفاتورة', 'Invoice deleted'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <Card>
        <div className="profile-head">
          <div className="brand-mark" style={{ width: 48, height: 48 }}><IconReceipt size={22} /></div>
          <div className="grow">
            <div className="profile-name" style={{ fontSize: 22 }}>{invoice.number}</div>
            <div className="profile-meta">
              <span>{invoice.patient_name}</span><span>·</span>
              <span>{formatDate(invoice.issued_at, lang, { weekday: true })}</span><span>·</span>
              <span>{invoice.doctor_name || '—'}</span>
            </div>
            <div className="row" style={{ gap: 6, marginTop: 8 }}>
              <Badge tone={statusTone(invoice.status)} dot>{statusLabel(invoice.status, lang)}</Badge>
              {invoice.visit ? <Badge tone="badge-muted">{L('زيارة', 'Visit')} #{invoice.visit.id}</Badge> : null}
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Button icon={<IconPrint size={15} />} onClick={print}>{L('طباعة', 'Print')}</Button>
            {invoice.visit_id ? <Button onClick={() => navigate(`/visits/${invoice.visit_id}`)}>{L('الزيارة', 'Visit')}</Button> : null}
            <IconButton label="delete" onClick={() => setConfirmDelete(true)}><IconTrash /></IconButton>
          </div>
        </div>
      </Card>

      <div className="grid-2-1">
        <Card>
          <CardHead title={L('بنود الفاتورة', 'Invoice lines')} />
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L('البيان', 'Description')}</th><th style={{ textAlign: 'end' }}>{L('الكمية', 'Qty')}</th><th style={{ textAlign: 'end' }}>{L('السعر', 'Price')}</th><th style={{ textAlign: 'end' }}>{L('الإجمالي', 'Amount')}</th></tr></thead>
              <tbody>
                {(invoice.items || []).map((item) => (
                  <tr key={item.id}>
                    <td>{item.description}</td>
                    <td style={{ textAlign: 'end' }} className="num">{item.qty}</td>
                    <td style={{ textAlign: 'end' }} className="num">{money(item.unit_price, settings.currency, lang)}</td>
                    <td style={{ textAlign: 'end' }} className="num strong">{money(item.qty * item.unit_price, settings.currency, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body" style={{ borderTop: '1px solid var(--line)' }}>
            <div style={{ maxWidth: 320, marginInlineStart: 'auto' }} className="stack">
              <div className="row-between small"><span className="muted">{L('المجموع', 'Subtotal')}</span><span className="num">{money(invoice.subtotal, settings.currency, lang)}</span></div>
              {invoice.discount ? <div className="row-between small"><span className="muted">{L('خصم', 'Discount')}</span><span className="num">−{money(invoice.discount, settings.currency, lang)}</span></div> : null}
              {invoice.tax_amount ? <div className="row-between small"><span className="muted">{L('ضريبة', 'Tax')} ({invoice.tax_rate}%)</span><span className="num">{money(invoice.tax_amount, settings.currency, lang)}</span></div> : null}
              <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}><span className="strong">{L('الإجمالي', 'Total')}</span><span className="num strong" style={{ fontSize: 18 }}>{money(invoice.total, settings.currency, lang)}</span></div>
              <div className="row-between small"><span className="muted">{L('المدفوع', 'Paid')}</span><span className="num" style={{ color: 'var(--teal)' }}>{money(invoice.paid, settings.currency, lang)}</span></div>
              <div className="row-between small"><span className="muted">{L('المتبقي', 'Balance')}</span><span className="num" style={{ color: remaining > 0 ? 'var(--red)' : 'var(--muted)', fontWeight: 600 }}>{money(remaining, settings.currency, lang)}</span></div>
            </div>
          </div>
        </Card>

        <div className="stack">
          {remaining > 0 ? (
            <Card>
              <CardHead title={L('تسجيل دفعة', 'Record payment')} sub={`${L('المتبقي', 'Balance')}: ${money(remaining, settings.currency, lang)}`} />
              <div className="card-body stack" style={{ gap: 10 }}>
                <Field label={L('المبلغ', 'Amount')}><input className="input" type="number" min={0} value={payAmount} onChange={(event) => setPayAmount(event.target.value)} dir="ltr" /></Field>
                <Field label={L('طريقة الدفع', 'Method')}>
                  <select className="select" value={method} onChange={(event) => setMethod(event.target.value)}>
                    {['cash', 'card', 'transfer', 'other'].map((item) => <option key={item} value={item}>{methodLabel(item, lang)}</option>)}
                  </select>
                </Field>
                <Button variant="primary" onClick={addPayment} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('تسجيل الدفعة', 'Record payment')}</Button>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHead title={L('الدفعات', 'Payments')} sub={`${invoice.payments?.length || 0}`} />
            <div className="timeline">
              {(invoice.payments || []).map((payment) => (
                <div className="timeline-row" key={payment.id}>
                  <div className="timeline-main">
                    <div className="strong num">{money(payment.amount, settings.currency, lang)}</div>
                    <div className="tiny muted">{methodLabel(payment.method, lang)} · {formatDateTime(payment.paid_at, lang)}</div>
                  </div>
                  <IconButton label="delete" onClick={() => removePayment(payment.id)}><IconTrash size={14} /></IconButton>
                </div>
              ))}
              {!invoice.payments?.length ? <div className="small muted" style={{ padding: 16 }}>{L('لا دفعات بعد', 'No payments yet')}</div> : null}
            </div>
          </Card>
        </div>
      </div>

      {confirmDelete ? (
        <ConfirmDialog
          title={L('حذف الفاتورة؟', 'Delete invoice?')}
          message={L('سيتم حذف الفاتورة وكل دفعاتها. لا يمكن التراجع.', 'The invoice and its payments are deleted permanently.')}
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

export function CashPage() {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const [date, setDate] = useState(todayISO());
  const { data, loading } = useAsync(() => api.invoices.dailyCash(date), [date]);

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <h2 style={{ fontSize: 22 }}>{L('تقرير الكاش اليومي', 'Daily cash report')}</h2>
          <p className="muted small">{L('كل الدفعات المسجلة في اليوم المحدد.', 'Every payment recorded on the selected day.')}</p>
        </div>
        <div className="row">
          <input className="input" type="date" style={{ width: 160 }} value={date} onChange={(event) => setDate(event.target.value)} dir="ltr" />
          <Button onClick={() => navigate('/invoices')}>{L('الفواتير', 'Invoices')}</Button>
        </div>
      </div>

      {loading && !data ? <Loading /> : null}

      {data ? (
        <>
          <div className="stat-grid">
            <Stat tone="teal" label={L('إجمالي المحصل', 'Total collected')} value={money(data.total, settings.currency, lang)} foot={`${data.payments.length} ${L('دفعة', 'payments')}`} />
            {data.byMethod.map((row) => (
              <Stat key={row.method} label={methodLabel(row.method, lang)} value={money(row.total, settings.currency, lang)} foot={`${row.count} ${L('عملية', 'transactions')}`} />
            ))}
            <Stat label={L('فواتير صادرة', 'Invoices issued')} value={number(data.issued.count)} foot={`${money(data.issued.total, settings.currency, lang)} ${L('إجمالي', 'total')}`} />
          </div>

          <Card>
            <CardHead title={L('الدفعات', 'Payments')} sub={formatDate(date, lang, { weekday: true })} />
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{L('الوقت', 'Time')}</th><th>{L('الفاتورة', 'Invoice')}</th><th>{L('المريض', 'Patient')}</th><th>{L('الطريقة', 'Method')}</th><th style={{ textAlign: 'end' }}>{L('المبلغ', 'Amount')}</th></tr></thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr key={payment.id} onClick={() => navigate(`/invoices/${payment.invoice_id}`)} style={{ cursor: 'pointer' }}>
                      <td>{formatDateTime(payment.paid_at, lang).split('·')[1]}</td>
                      <td className="mono">{payment.number}</td>
                      <td>{payment.patient_name}</td>
                      <td>{methodLabel(payment.method, lang)}</td>
                      <td style={{ textAlign: 'end' }} className="num strong">{money(payment.amount, settings.currency, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.payments.length ? <EmptyState title={L('لا دفعات في هذا اليوم', 'No payments this day')} /> : null}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
