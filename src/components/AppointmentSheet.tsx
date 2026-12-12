import React, { useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatDate, formatTime, ageLabel, money } from '../lib/format';
import { genderLabel, statusLabel, statusTone, useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { navigate } from '../lib/router';
import { Avatar, Badge, Button, ConfirmDialog, Drawer, KeyValue, Loading, useToast } from './ui';
import { IconAlert, IconCheckCircle, IconDoor, IconNote, IconPhone, IconTrash, IconX } from './icons';
import type { Appointment } from '../lib/types';

export function AppointmentSheet({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged?: () => void }) {
  const { L, lang } = useI18n();
  const { settings } = useStore();
  const toast = useToast();
  const { data, loading, reload } = useAsync<Appointment>(() => api.appointments.get(id), [id]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function change(status: string) {
    setBusy(true);
    try {
      await api.appointments.setStatus(id, status);
      reload();
      onChanged?.();
      toast.push(L('تم تحديث حالة الموعد', 'Appointment status updated'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.appointments.remove(id);
      setConfirmDelete(false);
      onChanged?.();
      onClose();
      toast.push(L('تم حذف الموعد', 'Appointment deleted'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  const appointment = data;

  return (
    <Drawer
      title={L('تفاصيل الموعد', 'Appointment')}
      onClose={onClose}
      footer={appointment ? (
        <>
          <Button variant="danger" size="sm" icon={<IconTrash size={14} />} onClick={() => setConfirmDelete(true)}>
            {L('حذف', 'Delete')}
          </Button>
          <div className="grow" />
          {appointment.status === 'scheduled' ? (
            <Button variant="primary" size="sm" icon={<IconCheckCircle size={15} />} disabled={busy} onClick={() => change('waiting')}>
              {L('تسجيل حضور', 'Check in')}
            </Button>
          ) : null}
          {appointment.status === 'waiting' ? (
            <Button variant="primary" size="sm" icon={<IconDoor size={15} />} disabled={busy} onClick={() => change('in_room')}>
              {L('دخول الغرفة', 'Send to room')}
            </Button>
          ) : null}
          {appointment.status === 'in_room' ? (
            <Button variant="primary" size="sm" icon={<IconNote size={15} />} onClick={() => navigate(`/visits/new?appointment=${appointment.id}&patient=${appointment.patient_id}&doctor=${appointment.doctor_id}`)}>
              {L('بدء الزيارة', 'Start visit')}
            </Button>
          ) : null}
          {['waiting', 'in_room'].includes(appointment.status) ? (
            <Button size="sm" onClick={() => change('no_show')} disabled={busy}>{L('لم يحضر', 'No-show')}</Button>
          ) : null}
        </>
      ) : null}
    >
      {loading || !appointment ? <Loading /> : (
        <div className="stack" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={appointment.patient_name} size="lg" />
            <div className="grow">
              <div className="strong" style={{ fontSize: 16 }}>{appointment.patient_name}</div>
              <div className="small muted">{appointment.patient_code} · {appointment.patient_phone}</div>
              <div className="row" style={{ gap: 6, marginTop: 6 }}>
                <Badge tone={statusTone(appointment.status)} dot>{statusLabel(appointment.status, lang)}</Badge>
                {appointment.patient_allergies ? <span className="chip allergy"><IconAlert size={12} />{appointment.patient_allergies}</span> : null}
              </div>
            </div>
          </div>

          <KeyValue items={[
            { label: L('التاريخ', 'Date'), value: formatDate(appointment.starts_at, lang, { weekday: true }) },
            { label: L('الوقت', 'Time'), value: `${formatTime(appointment.starts_at, lang)} · ${appointment.duration_min} ${L('دقيقة', 'min')}` },
            { label: L('الطبيب', 'Doctor'), value: appointment.doctor_name },
            { label: L('السبب', 'Reason'), value: appointment.reason || '—' },
            { label: L('العمر', 'Age'), value: ageLabel(appointment.patient_birth_date, lang) },
          ]} />

          <div className="row wrap" style={{ gap: 8 }}>
            <Button size="sm" onClick={() => navigate(`/patients/${appointment.patient_id}`)}>{L('ملف المريض', 'Patient file')}</Button>
            <Button size="sm" icon={<IconPhone size={14} />} onClick={() => { window.location.href = `tel:${appointment.patient_phone}`; }}>{L('اتصال', 'Call')}</Button>
          </div>

          {appointment.notes ? (
            <div>
              <div className="form-section-title">{L('ملاحظات', 'Notes')}</div>
              <p className="small">{appointment.notes}</p>
            </div>
          ) : null}

          {appointment.status !== 'done' && appointment.status !== 'cancelled' ? (
            <Button variant="ghost" size="sm" icon={<IconX size={14} />} onClick={() => change('cancelled')} disabled={busy}>
              {L('إلغاء الموعد', 'Cancel appointment')}
            </Button>
          ) : null}
          <div className="tiny muted">
            {L('رسوم الكشف المتوقعة', 'Expected fee')}: {money(appointment.duration_min ? 250 : 250, settings.currency, lang)}
          </div>
        </div>
      )}
      {confirmDelete ? (
        <ConfirmDialog
          title={L('حذف الموعد؟', 'Delete appointment?')}
          message={L('سيتم حذف الموعد نهائيًا. لا يمكن التراجع.', 'This permanently deletes the appointment.')}
          confirmLabel={L('حذف', 'Delete')}
          cancelLabel={L('إلغاء', 'Cancel')}
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
    </Drawer>
  );
}
