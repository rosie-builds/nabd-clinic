import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { addDaysISO, formatDate, formatTime, minutesFromTime, startOfWeekISO, timeFromMinutes, todayISO, to12h, weekdayShort } from '../lib/format';
import { statusLabel, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate, useRoute } from '../lib/router';
import { Avatar, Badge, Button, Card, EmptyState, Field, Loading, Modal, Segmented, useToast } from '../components/ui';
import { AppointmentSheet } from '../components/AppointmentSheet';
import { IconCalendar, IconChevronLeft, IconChevronRight, IconPlus, IconSearch, IconX } from '../components/icons';
import type { Patient } from '../lib/types';

export function AppointmentsPage() {
  const { L, lang } = useI18n();
  const { doctors } = useStore();
  const route = useRoute();
  const toast = useToast();
  const [date, setDate] = useState(route.query.get('date') || todayISO());
  const [view, setView] = useState<'day' | 'week'>('day');
  const [doctorId, setDoctorId] = useState<number | null>(route.query.get('doctor') ? Number(route.query.get('doctor')) : null);
  const [focus, setFocus] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [prefill, setPrefill] = useState<{ patientId?: number; doctorId?: number; date?: string }>({});

  const rangeEnd = view === 'day' ? date : addDaysISO(startOfWeekISO(date), 6);
  const rangeStart = view === 'day' ? date : startOfWeekISO(date);

  const { data, loading, reload } = useAsync(
    () => api.appointments.range({ from: rangeStart, to: rangeEnd, doctorId }),
    [rangeStart, rangeEnd, doctorId],
  );

  useEffect(() => {
    if (route.query.get('new') === '1') {
      setPrefill({
        patientId: route.query.get('patient') ? Number(route.query.get('patient')) : undefined,
        doctorId: route.query.get('doctor') ? Number(route.query.get('doctor')) : undefined,
        date: route.query.get('date') || date,
      });
      setCreating(true);
    }
  }, [route.query]);

  const activeDoctors = useMemo(() => doctors.filter((doctor) => doctor.active && (!doctorId || doctor.id === doctorId)), [doctors, doctorId]);
  const boardStart = useMemo(() => {
    const starts = activeDoctors.map((doctor) => minutesFromTime(doctor.work_start));
    const value = starts.length ? Math.min(...starts) : minutesFromTime('09:00');
    return Math.floor(value / 60) * 60;
  }, [activeDoctors]);
  const boardEnd = useMemo(() => {
    const ends = activeDoctors.map((doctor) => minutesFromTime(doctor.work_end));
    const value = ends.length ? Math.max(...ends) : minutesFromTime('21:00');
    return Math.ceil(value / 60) * 60;
  }, [activeDoctors]);
  const slotHeight = 44;

  function closeNew() {
    setCreating(false);
    navigate(`/appointments?date=${date}`);
  }

  const weekDays = Array.from({ length: 7 }, (_, index) => addDaysISO(startOfWeekISO(date), index));

  return (
    <div className="stack">
      <div className="cal-toolbar row-between wrap">
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="date-nav">
            <button className="icon-btn" onClick={() => setDate(addDaysISO(date, view === 'day' ? -1 : -7))} aria-label="previous"><IconChevronRight size={16} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => setDate(todayISO())}>{L('اليوم', 'Today')}</button>
            <div className="date">
              {view === 'day'
                ? formatDate(date, lang, { weekday: true })
                : `${formatDate(rangeStart, lang, { short: true })} — ${formatDate(rangeEnd, lang, { short: true })}`}
            </div>
            <button className="icon-btn" onClick={() => setDate(addDaysISO(date, view === 'day' ? 1 : 7))} aria-label="next"><IconChevronLeft size={16} /></button>
          </div>
          <Segmented
            value={view}
            onChange={(next) => setView(next)}
            options={[{ value: 'day', label: L('يوم', 'Day') }, { value: 'week', label: L('أسبوع', 'Week') }]}
          />
          <select className="select" style={{ width: 200 }} value={doctorId ?? ''} onChange={(event) => setDoctorId(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{L('كل الأطباء', 'All doctors')}</option>
            {doctors.filter((doctor) => doctor.active).map((doctor) => (
              <option key={doctor.id} value={doctor.id}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</option>
            ))}
          </select>
        </div>
        <div className="row">
          <input className="input" type="date" style={{ width: 150 }} value={date} onChange={(event) => setDate(event.target.value || todayISO())} dir="ltr" />
          <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => { setPrefill({ date }); setCreating(true); }}>{L('موعد جديد', 'New appointment')}</Button>
        </div>
      </div>

      <div className="row wrap small muted" style={{ gap: 12 }}>
        {['scheduled', 'waiting', 'in_room', 'done', 'no_show'].map((status) => (
          <span key={status} className="row" style={{ gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 99, background: statusColor(status) }} />
            {statusLabel(status, lang)}
          </span>
        ))}
        <span style={{ marginInlineStart: 'auto' }}>{data ? `${data.length} ${L('موعد', 'appointments')}` : ''}</span>
      </div>

      {loading && !data ? <Loading /> : null}

      {view === 'day' ? (
        <Card>
          <div className="board">
            <div className="board-head">
              <div className="gutter" />
              {activeDoctors.map((doctor) => {
                const worksToday = doctor.work_days.split(',').map(Number).includes(new Date(date + 'T00:00:00').getDay());
                return (
                  <div className="board-doc" key={doctor.id}>
                    <div className="name"><span style={{ width: 8, height: 8, borderRadius: 99, background: doctor.color }} />{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</div>
                    <div className="sub">{worksToday ? `${to12h(doctor.work_start, lang)} – ${to12h(doctor.work_end, lang)}` : L('إجازة اليوم', 'Off today')}</div>
                  </div>
                );
              })}
            </div>
            <div className="board-body">
              <div className="board-times">
                {Array.from({ length: (boardEnd - boardStart) / 30 }, (_, index) => (
                  <div className="board-time" key={index} style={{ height: slotHeight }}>
                    {index % 2 === 0 ? to12h(timeFromMinutes(boardStart + index * 30), lang) : ''}
                  </div>
                ))}
              </div>
              {activeDoctors.map((doctor) => {
                const items = (data || []).filter((appointment) => appointment.doctor_id === doctor.id);
                const worksToday = doctor.work_days.split(',').map(Number).includes(new Date(date + 'T00:00:00').getDay());
                return (
                  <div className="board-col" key={doctor.id} style={{ opacity: worksToday ? 1 : 0.55 }}>
                    {Array.from({ length: (boardEnd - boardStart) / 30 }, (_, index) => <div className="slot-line" key={index} />)}
                    {items.map((appointment) => {
                      const startMin = minutesFromTime(appointment.starts_at.slice(11, 16));
                      const top = ((startMin - boardStart) / 30) * slotHeight;
                      const height = Math.max((appointment.duration_min / 30) * slotHeight - 4, 30);
                      return (
                        <div
                          key={appointment.id}
                          className={`appt-card st-${appointment.status}`}
                          style={{ top, height }}
                          onClick={() => setFocus(appointment.id)}
                          title={`${appointment.patient_name} · ${formatTime(appointment.starts_at, lang)}`}
                        >
                          <div className="t">
                            <span className="p">{appointment.patient_name}</span>
                            <span className="tiny" style={{ whiteSpace: 'nowrap' }}>{formatTime(appointment.starts_at, lang)}</span>
                          </div>
                          {height > 46 ? <div className="tiny muted truncate">{appointment.patient_code} · {appointment.reason}</div> : null}
                        </div>
                      );
                    })}
                    {!items.length && worksToday ? (
                      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'var(--muted)', fontSize: 11.5 }}>{L('لا مواعيد', 'No appointments')}</div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      ) : (
        <div className="week-grid">
          {weekDays.map((day) => {
            const items = (data || []).filter((appointment) => appointment.starts_at.startsWith(day));
            const isToday = day === todayISO();
            return (
              <div className={`week-day ${isToday ? 'today' : ''}`} key={day}>
                <div className="wd-head">
                  <div>
                    <div>{weekdayShort(new Date(day + 'T00:00:00').getDay(), lang)}</div>
                    <div className="wd-date">{Number(day.slice(8))}</div>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    <Badge tone="badge-muted">{items.length}</Badge>
                    <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => { setDate(day); setView('day'); }} title={L('عرض اليوم', 'Open day')}><IconCalendar size={13} /></button>
                  </div>
                </div>
                <div className="stack" style={{ gap: 4 }}>
                  {items.slice(0, 9).map((appointment) => (
                    <div className="week-item" key={appointment.id} onClick={() => setFocus(appointment.id)}>
                      <span className="dot" style={{ background: appointment.doctor_color }} />
                      <span className="num" style={{ color: 'var(--muted)' }}>{formatTime(appointment.starts_at, lang)}</span>
                      <span className="truncate">{appointment.patient_name}</span>
                    </div>
                  ))}
                  {items.length > 9 ? <div className="tiny muted">+{items.length - 9} {L('أخرى', 'more')}</div> : null}
                  {!items.length ? <div className="tiny muted" style={{ padding: '8px 0' }}>{L('لا مواعيد', 'None')}</div> : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!activeDoctors.length ? <EmptyState title={L('لا أطباء نشطين', 'No active doctors')} action={<Button onClick={() => navigate('/doctors')}>{L('إدارة الأطباء', 'Manage doctors')}</Button>} /> : null}

      {focus ? <AppointmentSheet id={focus} onClose={() => setFocus(null)} onChanged={reload} /> : null}
      {creating ? (
        <NewAppointmentModal
          initial={prefill}
          onClose={closeNew}
          onSaved={() => { setCreating(false); reload(); navigate(`/appointments?date=${date}`); toast.push(L('تم حجز الموعد', 'Appointment booked'), 'ok'); }}
        />
      ) : null}
    </div>
  );
}

function statusColor(status: string) {
  return ({ scheduled: '#9fb0c9', waiting: '#b8781a', in_room: '#2456a6', done: '#0d9686', no_show: '#b93a2c', cancelled: '#a9b3c4' } as Record<string, string>)[status] || '#9fb0c9';
}

export function NewAppointmentModal({ initial, onClose, onSaved }: {
  initial: { patientId?: number; doctorId?: number; date?: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const { L, lang } = useI18n();
  const { doctors } = useStore();
  const toast = useToast();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [showResults, setShowResults] = useState(false);
  const debounced = useDebounced(query, 200);
  const [doctorId, setDoctorId] = useState<number>(initial.doctorId || doctors.find((doctor) => doctor.active)?.id || 0);
  const [date, setDate] = useState(initial.date || todayISO());
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(20);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initial.patientId) return;
    api.patients.get(initial.patientId).then((detail) => setPatient(detail.patient)).catch(() => {});
  }, [initial.patientId]);

  useEffect(() => {
    if (!debounced.trim()) { setResults([]); return; }
    let alive = true;
    api.patients.list({ q: debounced.trim(), page: 1, pageSize: 6 })
      .then((page) => { if (alive) setResults(page.rows); })
      .catch(() => {});
    return () => { alive = false; };
  }, [debounced]);

  useEffect(() => {
    const doctor = doctors.find((item) => item.id === doctorId);
    if (doctor) setDuration(doctor.slot_minutes);
  }, [doctorId]);

  async function suggest() {
    if (!doctorId) return;
    const slot = await api.appointments.nextFree(doctorId, date);
    if (slot) { setTime(slot.starts_at.slice(11, 16)); setDuration(slot.duration_min); toast.push(L('أقرب وقت متاح تم اختياره', 'Next free slot selected'), 'ok'); }
    else toast.push(L('لا يوجد وقت متاح في هذا اليوم', 'No free slot that day'), 'err');
  }

  async function save() {
    if (!patient) { toast.push(L('اختر المريض أولًا', 'Pick a patient first'), 'err'); return; }
    if (!doctorId) { toast.push(L('اختر الطبيب', 'Pick a doctor'), 'err'); return; }
    setBusy(true);
    try {
      await api.appointments.create({ patient_id: patient.id, doctor_id: doctorId, starts_at: `${date}T${time}`, duration_min: duration, reason });
      onSaved();
    } catch (error: any) {
      if (error.code === 'CONFLICT') toast.push(L('هذا الوقت محجوز لنفس الطبيب. اختر وقتًا آخر.', 'That slot is already booked for this doctor.'), 'err');
      else toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={L('حجز موعد جديد', 'New appointment')}
      onClose={onClose}
      width="wide"
      footer={<><Button onClick={onClose}>{L('إلغاء', 'Cancel')}</Button><Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حجز الموعد', 'Book')}</Button></>}
    >
      <div className="form-grid">
        <Field label={L('المريض', 'Patient')} span>
          {patient ? (
            <div className="row" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }}>
              <Avatar name={patient.name_ar} size="sm" />
              <div className="grow">
                <div className="strong small">{patient.name_ar}</div>
                <div className="tiny muted">{patient.code} · {patient.phone}</div>
              </div>
              <button className="icon-btn" onClick={() => setPatient(null)} aria-label="clear"><IconX size={15} /></button>
            </div>
          ) : (
            <div style={{ position: 'relative' }}>
              <div className="global-search" style={{ width: '100%' }}>
                <IconSearch />
                <input
                  autoFocus
                  value={query}
                  placeholder={L('ابحث بالاسم أو الكود أو الهاتف…', 'Search name, code or phone…')}
                  onChange={(event) => { setQuery(event.target.value); setShowResults(true); }}
                  onFocus={() => setShowResults(true)}
                />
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
            {doctors.filter((doctor) => doctor.active).map((doctor) => (
              <option key={doctor.id} value={doctor.id}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</option>
            ))}
          </select>
        </Field>
        <Field label={L('التاريخ', 'Date')}><input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} dir="ltr" /></Field>
        <Field label={L('الوقت', 'Time')} hint={<button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0, height: 'auto' }} onClick={suggest}>{L('اقترح أقرب وقت متاح', 'Suggest next free slot')}</button>}>
          <input className="input" type="time" value={time} onChange={(event) => setTime(event.target.value)} dir="ltr" />
        </Field>
        <Field label={L('المدة (دقيقة)', 'Duration (min)')}><input className="input" type="number" min={5} max={240} step={5} value={duration} onChange={(event) => setDuration(Number(event.target.value))} dir="ltr" /></Field>
        <Field label={L('سبب الزيارة', 'Reason')} span><input className="input" value={reason} onChange={(event) => setReason(event.target.value)} placeholder={L('متابعة، كشف أول…', 'Follow-up, first visit…')} /></Field>
      </div>
    </Modal>
  );
}
