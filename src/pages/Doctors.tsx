import React, { useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate } from '../lib/router';
import { to12h, weekdayShort } from '../lib/format';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Field, IconButton, Modal, Toggle, useToast } from '../components/ui';
import { IconCalendar, IconEdit, IconPhone, IconPlus, IconStethoscope, IconTrash } from '../components/icons';
import type { Doctor } from '../lib/types';

const COLORS = ['#2456A6', '#0D9686', '#6446C9', '#B8781A', '#B23F78', '#4C6B8A', '#2F6BC4', '#8A5A2B'];

export function DoctorsPage() {
  const { L, lang } = useI18n();
  const { doctors, refreshDoctors } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<Doctor | 'new' | null>(null);
  const [removing, setRemoving] = useState<Doctor | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      const result = await api.doctors.remove(removing.id);
      toast.push(result.deactivated
        ? L('الطبيب لديه مواعيد، تم إيقافه بدل الحذف', 'Doctor has appointments, so the profile was deactivated')
        : L('تم حذف الطبيب', 'Doctor deleted'), 'ok');
      setRemoving(null);
      refreshDoctors();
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
          <h2 style={{ fontSize: 22 }}>{L('فريق العيادة', 'Clinic team')}</h2>
          <p className="muted small">{L('مواعيد العمل تحدد جدول الحجز والتنبيهات.', 'Working hours drive the booking grid.')}</p>
        </div>
        <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setEditing('new')}>{L('طبيب جديد', 'New doctor')}</Button>
      </div>

      {!doctors.length ? <EmptyState icon={<IconStethoscope size={30} />} title={L('لا أطباء بعد', 'No doctors yet')} action={<Button variant="primary" onClick={() => setEditing('new')}>{L('إضافة طبيب', 'Add doctor')}</Button>} /> : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 14 }}>
        {doctors.map((doctor) => {
          const days = doctor.work_days.split(',').map(Number);
          return (
            <Card key={doctor.id} className="card-pad" style={{ opacity: doctor.active ? 1 : 0.62 }}>
              <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
                <Avatar name={doctor.name_ar} color={doctor.color} size="lg" />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="strong" style={{ fontSize: 16 }}>{lang === 'ar' ? doctor.name_ar : doctor.name_en || doctor.name_ar}</span>
                    {!doctor.active ? <Badge tone="badge-muted">{L('موقوف', 'Inactive')}</Badge> : null}
                  </div>
                  <div className="small muted">{lang === 'ar' ? doctor.specialty_ar : doctor.specialty_en || doctor.specialty_ar}</div>
                  <div className="tiny muted row" style={{ gap: 6, marginTop: 4 }}><IconPhone size={12} />{doctor.phone || '—'}</div>
                </div>
                <div className="row" style={{ gap: 2 }}>
                  <IconButton label="edit" onClick={() => setEditing(doctor)}><IconEdit size={15} /></IconButton>
                  <IconButton label="delete" onClick={() => setRemoving(doctor)}><IconTrash size={15} /></IconButton>
                </div>
              </div>

              <div className="row wrap" style={{ gap: 5, marginTop: 14 }}>
                {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                  <span
                    key={day}
                    className="badge"
                    style={{
                      background: days.includes(day) ? `${doctor.color}18` : 'var(--surface-3)',
                      color: days.includes(day) ? doctor.color : 'var(--muted)',
                      minWidth: 44,
                      justifyContent: 'center',
                    }}
                  >
                    {weekdayShort(day, lang)}
                  </span>
                ))}
              </div>

              <div className="row-between" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <div className="small">
                  <span className="muted">{L('ساعات العمل', 'Hours')}: </span>
                  <span className="strong">{to12h(doctor.work_start, lang)} – {to12h(doctor.work_end, lang)}</span>
                  <div className="tiny muted">{L('مدة الكشف', 'Slot')} {doctor.slot_minutes} {L('دقيقة', 'min')}</div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                    <Badge tone={doctor.today_visits ? 'badge-teal' : 'badge-muted'}>{doctor.today_visits || 0} {L('اليوم', 'today')}</Badge>
                    <Badge tone="badge-blue">{doctor.upcoming || 0} {L('قادم', 'upcoming')}</Badge>
                  </div>
                  <Button size="sm" variant="ghost" icon={<IconCalendar size={14} />} style={{ marginTop: 6 }} onClick={() => navigate(`/appointments?doctor=${doctor.id}`)}>
                    {L('جدول اليوم', "Today's schedule")}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {editing ? (
        <DoctorForm
          doctor={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refreshDoctors(); toast.push(L('تم حفظ بيانات الطبيب', 'Doctor saved'), 'ok'); }}
        />
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={L('حذف الطبيب؟', 'Delete doctor?')}
          message={L('إذا كانت لديه مواعيد أو زيارات سيتم إيقافه فقط للحفاظ على السجلات.', 'If the doctor has appointments or visits, the profile is only deactivated to keep history intact.')}
          confirmLabel={L('تأكيد', 'Confirm')}
          cancelLabel={L('إلغاء', 'Cancel')}
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}

function DoctorForm({ doctor, onClose, onSaved }: { doctor: Doctor | null; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState({
    name_ar: doctor?.name_ar || '',
    name_en: doctor?.name_en || '',
    specialty_ar: doctor?.specialty_ar || '',
    specialty_en: doctor?.specialty_en || '',
    phone: doctor?.phone || '',
    color: doctor?.color || COLORS[0],
    work_days: (doctor?.work_days || '0,1,2,3,4').split(',').map(Number),
    work_start: doctor?.work_start || '09:00',
    work_end: doctor?.work_end || '17:00',
    slot_minutes: doctor?.slot_minutes || 20,
    active: doctor ? Boolean(doctor.active) : true,
  });
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: any) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!form.name_ar.trim()) { toast.push(L('اسم الطبيب مطلوب', 'Doctor name is required'), 'err'); return; }
    if (!form.work_days.length) { toast.push(L('اختر يوم عمل واحدًا على الأقل', 'Pick at least one working day'), 'err'); return; }
    setBusy(true);
    try {
      const payload = { ...form, active: form.active ? 1 : 0 };
      if (doctor) await api.doctors.update(doctor.id, payload as any);
      else await api.doctors.create(payload as any);
      onSaved();
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={doctor ? L('تعديل بيانات الطبيب', 'Edit doctor') : L('طبيب جديد', 'New doctor')}
      onClose={onClose}
      width="wide"
      footer={<><Button onClick={onClose}>{L('إلغاء', 'Cancel')}</Button><Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حفظ', 'Save')}</Button></>}
    >
      <div className="form-grid">
        <Field label={L('الاسم (عربي)', 'Name (Arabic)')}><input className="input" value={form.name_ar} onChange={(event) => set('name_ar', event.target.value)} placeholder="د. هالة منصور" /></Field>
        <Field label={L('الاسم (إنجليزي)', 'Name (English)')}><input className="input" value={form.name_en} onChange={(event) => set('name_en', event.target.value)} dir="ltr" /></Field>
        <Field label={L('التخصص (عربي)', 'Specialty (Arabic)')}><input className="input" value={form.specialty_ar} onChange={(event) => set('specialty_ar', event.target.value)} placeholder="باطنة" /></Field>
        <Field label={L('التخصص (إنجليزي)', 'Specialty (English)')}><input className="input" value={form.specialty_en} onChange={(event) => set('specialty_en', event.target.value)} dir="ltr" /></Field>
        <Field label={L('الهاتف', 'Phone')}><input className="input" value={form.phone} onChange={(event) => set('phone', event.target.value)} dir="ltr" /></Field>
        <Field label={L('لون الجدول', 'Schedule colour')}>
          <div className="row" style={{ gap: 6 }}>
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => set('color', color)}
                aria-label={color}
                style={{
                  width: 30, height: 30, borderRadius: 9, background: color, cursor: 'pointer',
                  border: form.color === color ? '2px solid var(--ink)' : '2px solid transparent',
                  boxShadow: form.color === color ? '0 0 0 2px #fff inset' : 'none',
                }}
              />
            ))}
          </div>
        </Field>
        <Field label={L('أيام العمل', 'Working days')} span>
          <div className="day-toggle">
            {[6, 0, 1, 2, 3, 4, 5].map((day) => (
              <button
                key={day}
                type="button"
                className={form.work_days.includes(day) ? 'on' : ''}
                onClick={() => set('work_days', form.work_days.includes(day) ? form.work_days.filter((item) => item !== day) : [...form.work_days, day])}
              >
                {weekdayShort(day, 'ar')}
              </button>
            ))}
          </div>
        </Field>
        <Field label={L('بداية العمل', 'Start time')}><input className="input" type="time" value={form.work_start} onChange={(event) => set('work_start', event.target.value)} dir="ltr" /></Field>
        <Field label={L('نهاية العمل', 'End time')}><input className="input" type="time" value={form.work_end} onChange={(event) => set('work_end', event.target.value)} dir="ltr" /></Field>
        <Field label={L('مدة الكشف (دقيقة)', 'Slot length (min)')}><input className="input" type="number" min={5} max={120} step={5} value={form.slot_minutes} onChange={(event) => set('slot_minutes', Number(event.target.value))} dir="ltr" /></Field>
        <Field label={L('الحالة', 'Status')}>
          <Toggle checked={form.active} onChange={(value) => set('active', value)} label={form.active ? L('نشط ويستقبل مواعيد', 'Active, accepts appointments') : L('موقوف', 'Inactive')} />
        </Field>
      </div>
    </Modal>
  );
}
