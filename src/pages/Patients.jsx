import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, unwrap } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';

const AVATAR = ['#EFECFF', '#E4F8F2', '#FEF4E2', '#FDECF3', '#E8F1FF'];
const INK = ['#5B4BD6', '#0E8A6C', '#A9711A', '#C43D77', '#2A6FD6'];
const STATUS = {
  booked: { ar: 'في الانتظار', en: 'Waiting', tone: 'amber' },
  done: { ar: 'تم', en: 'Done', tone: 'mint' },
  cancelled: { ar: 'ملغي', en: 'Cancelled', tone: 'pink' },
  no_show: { ar: 'لم يحضر', en: 'No show', tone: 'pink' },
};
const money = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
const age = (birth) => {
  if (!birth) return '—';
  const years = Math.floor((Date.now() - new Date(birth).getTime()) / (365.25 * 86400000));
  return Number.isFinite(years) && years > 0 && years < 130 ? years : '—';
};

export default function Patients({ lang, L, toast, search, onSearch }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('overview');
  const [visits, setVisits] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    try {
      const result = await unwrap(api.list('patients', { page: 1, pageSize: 200, search, sort: 'created_at', dir: 'desc' }));
      setRows(result.rows);
      setTotal(result.total);
      setSelected((current) => current || result.rows[0] || null);
    } catch (error) { toast(error.message, 'error'); }
  }, [search, toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      try {
        const [appointments, bills] = await Promise.all([
          unwrap(api.list('appointments', { page: 1, pageSize: 100, search: selected.name })),
          unwrap(api.list('invoices', { page: 1, pageSize: 100, search: selected.name })),
        ]);
        setVisits(appointments.rows.filter((row) => row.patient_id === selected.id));
        setInvoices(bills.rows.filter((row) => row.patient_id === selected.id));
      } catch (error) { /* ignore */ }
    })();
  }, [selected]);

  const filtered = useMemo(() => (filter === 'new'
    ? rows.filter((row) => String(row.created_at).slice(0, 7) === new Date().toISOString().slice(0, 7))
    : rows), [rows, filter]);

  const openNew = () => { setForm({ name: '', phone: '', gender: '', birth_date: '', address: '', notes: '' }); setErrors({}); setEditing({}); };

  const save = async () => {
    try {
      const result = await unwrap(api.save('patients', { ...form, id: editing && editing.id }));
      if (result && result.ok === false) { setErrors(result.errors || {}); return; }
      toast(L(['تم الحفظ', 'Saved']));
      setEditing(null);
      load();
    } catch (error) { toast(error.message, 'error'); }
  };

  const outstanding = invoices.reduce((sum, invoice) => sum + (Number(invoice.total || 0) - Number(invoice.paid || 0)), 0);

  return (
    <div className="nv-split">
      <div className="nv-list">
        <div className="nv-search">
          <Icon.search size={16} />
          <input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={L(['دور باسم المريض أو رقم الملف', 'Search by name or file number'])} />
        </div>
        <div className="nv-filters">
          <button className={`f ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>{L(['كل المرضى', 'All'])} {total}</button>
          <button className={`f ${filter === 'new' ? 'on' : ''}`} onClick={() => setFilter('new')}>{L(['جدد هذا الشهر', 'New this month'])}</button>
          <div style={{ flex: 1 }} />
          <button className="f on" onClick={openNew}><Icon.plus size={12} /> {L(['جديد', 'New'])}</button>
        </div>
        <div className="nv-rows">
          {filtered.map((row, index) => (
            <div key={row.id} className={`nv-prow ${selected && selected.id === row.id ? 'on' : ''}`} onClick={() => { setSelected(row); setTab('overview'); }}>
              <span className="av" style={{ background: AVATAR[index % 5], color: INK[index % 5] }}>{row.name.slice(0, 1)}</span>
              <div>
                <div className="n">{row.name}</div>
                <div className="m">{L(['ملف', 'File'])} NB-{row.id.slice(-4)} · {age(row.birth_date)} {L(['سنة', 'y'])} · {row.phone || '—'}</div>
              </div>
              <span className="t">{String(row.created_at).slice(5, 10)}</span>
            </div>
          ))}
          {!filtered.length ? <p style={{ padding: 14, fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش نتائج', 'No results'])}</p> : null}
        </div>
      </div>

      <div className="nv-detail">
        {selected ? (
          <>
            <div className="nv-dhead">
              <span className="av" style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}>{selected.name.slice(0, 1)}</span>
              <div>
                <h2>{selected.name}</h2>
                <p>
                  NB-{selected.id.slice(-4)} · {age(selected.birth_date)} {L(['سنة', 'years'])} ·{' '}
                  {selected.gender === 'female' ? L(['أنثى', 'Female']) : selected.gender === 'male' ? L(['ذكر', 'Male']) : '—'} · {selected.phone || '—'}
                </p>
              </div>
              <div className="nv-actions">
                <button className="nv-btn"><Icon.calendar size={15} /> {L(['ميعاد جديد', 'New appointment'])}</button>
                <button className="nv-btn"><Icon.invoice size={15} /> {L(['فاتورة', 'Invoice'])}</button>
                <button className="nv-btn primary" onClick={() => { setForm({ ...selected }); setErrors({}); setEditing(selected); }}>{L(['تعديل الملف', 'Edit file'])}</button>
              </div>
            </div>

            <div className="nv-vitals">
              <div className="nv-vital"><div className="l">{L(['الموبايل', 'Phone'])}</div><div className="v" style={{ fontSize: 14 }}>{selected.phone || '—'}</div></div>
              <div className="nv-vital"><div className="l">{L(['تاريخ الميلاد', 'Birth date'])}</div><div className="v" style={{ fontSize: 14 }}>{selected.birth_date || '—'}</div></div>
              <div className="nv-vital"><div className="l">{L(['العنوان', 'Address'])}</div><div className="v" style={{ fontSize: 14 }}>{selected.address || '—'}</div></div>
              <div className="nv-vital"><div className="l">{L(['زيارات', 'Visits'])}</div><div className="v">{visits.length}</div><div className="s">{L(['مسجلة', 'recorded'])}</div></div>
            </div>

            <div className="nv-tabs">
              {[['overview', ['نظرة عامة', 'Overview']], ['visits', ['الزيارات', 'Visits']], ['invoices', ['الفواتير', 'Invoices']]].map(([key, label]) => (
                <button key={key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{L(label)}</button>
              ))}
            </div>

            {tab === 'overview' ? (
              <>
                <div className="nv-sec">
                  <h4>{L(['آخر الزيارات', 'Recent visits'])}</h4>
                  {visits.slice(0, 5).map((visit) => {
                    const status = STATUS[visit.status] || STATUS.booked;
                    return (
                      <div className="nv-line" key={visit.id}>
                        <span className="d">{String(visit.scheduled_at).slice(0, 10)}</span>
                        <span>{visit.doctor || '—'}</span>
                        <span className="end"><span className={`nv-tag ${status.tone}`}>{status[lang] || status.en}</span></span>
                      </div>
                    );
                  })}
                  {!visits.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش زيارات مسجلة', 'No visits yet'])}</p> : null}
                </div>
                <div className="nv-sec">
                  <h4>{L(['الفواتير', 'Invoices'])}</h4>
                  {invoices.slice(0, 4).map((invoice) => (
                    <div className="nv-line" key={invoice.id}>
                      <span className="d">{invoice.number}</span>
                      <span>{String(invoice.issue_date).slice(0, 10)}</span>
                      <span className="end"><span className={`nv-tag ${invoice.status === 'paid' ? 'mint' : invoice.status === 'partial' ? 'amber' : 'pink'}`}>{money(invoice.total)} ج.م</span></span>
                    </div>
                  ))}
                  {!invoices.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش فواتير', 'No invoices'])}</p> : null}
                  {invoices.length ? <div className="nv-total"><span>{L(['المتبقي', 'Outstanding'])}</span><b>{money(outstanding)} ج.م</b></div> : null}
                </div>
                {selected.notes ? (
                  <div className="nv-sec">
                    <h4>{L(['ملاحظات', 'Notes'])}</h4>
                    <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.9 }}>{selected.notes}</p>
                  </div>
                ) : null}
              </>
            ) : null}

            {tab === 'visits' ? (
              <div className="nv-sec">
                {visits.map((visit) => {
                  const status = STATUS[visit.status] || STATUS.booked;
                  return (
                    <div className="nv-line" key={visit.id}>
                      <span className="d">{String(visit.scheduled_at).slice(0, 16)}</span>
                      <span>{visit.doctor || '—'}</span>
                      <span style={{ color: 'var(--muted)', fontSize: 11 }}>{visit.duration_min} {L(['دقيقة', 'min'])}</span>
                      <span className="end"><span className={`nv-tag ${status.tone}`}>{status[lang] || status.en}</span></span>
                    </div>
                  );
                })}
                {!visits.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش زيارات', 'No visits'])}</p> : null}
              </div>
            ) : null}

            {tab === 'invoices' ? (
              <div className="nv-sec">
                {invoices.map((invoice) => (
                  <div className="nv-line" key={invoice.id}>
                    <span className="d">{invoice.number}</span>
                    <span>{String(invoice.issue_date).slice(0, 10)}</span>
                    <span style={{ color: 'var(--muted)', fontSize: 11 }}>{L(['مدفوع', 'paid'])} {money(invoice.paid)}</span>
                    <span className="end"><b>{money(invoice.total)} ج.م</b></span>
                  </div>
                ))}
                {!invoices.length ? <p style={{ fontSize: 12, color: 'var(--muted)' }}>{L(['مفيش فواتير', 'No invoices'])}</p> : null}
              </div>
            ) : null}
          </>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--muted)' }}>{L(['اختار مريض من القايمة', 'Pick a patient from the list'])}</p>
        )}
      </div>

      {editing ? (
        <Modal
          title={`${editing.id ? L(['تعديل', 'Edit']) : L(['مريض جديد', 'New patient'])}`}
          onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{L(['إلغاء', 'Cancel'])}</button><button className="btn primary" onClick={save}>{L(['حفظ', 'Save'])}</button></>}
        >
          <div className="form-grid">
            {[['name', ['الاسم', 'Name'], 'text', true], ['phone', ['الموبايل', 'Phone'], 'text'], ['birth_date', ['تاريخ الميلاد', 'Birth date'], 'date'], ['address', ['العنوان', 'Address'], 'text'], ['notes', ['ملاحظات', 'Notes'], 'text']].map(([key, label, type, required]) => (
              <div className="field" key={key}>
                <label>{L(label)}{required ? ' *' : ''}</label>
                <input type={type} value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
                {errors[key] ? <span className="error">{errors[key]}</span> : null}
              </div>
            ))}
            <div className="field">
              <label>{L(['النوع', 'Gender'])}</label>
              <select value={form.gender || ''} onChange={(event) => setForm({ ...form, gender: event.target.value })}>
                <option value="">—</option>
                <option value="male">{L(['ذكر', 'Male'])}</option>
                <option value="female">{L(['أنثى', 'Female'])}</option>
              </select>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
