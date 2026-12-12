import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { CURRENCIES, todayISO } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useStore } from '../lib/store';
import { Button, Card, CardHead, ConfirmDialog, Field, KeyValue, Loading, useToast } from '../components/ui';
import { IconAlert, IconBuilding, IconCheckCircle, IconDownload, IconUpload } from '../components/icons';
import type { Settings } from '../lib/types';

export function SettingsPage() {
  const { L, lang, setLang } = useI18n();
  const { settings, refreshSettings, reloadAll } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<Settings>(settings);
  const [busy, setBusy] = useState(false);
  const [importState, setImportState] = useState<{ payload: any; path: string; counts: Record<string, number>; errors: string[] } | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);
  const info = useAsync(() => api.app.info(), []);

  useEffect(() => { setForm(settings); }, [settings]);

  const set = (key: keyof Settings, value: any) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    setBusy(true);
    try {
      await api.settings.save(form);
      await refreshSettings();
      if (form.language !== lang) setLang(form.language);
      toast.push(L('تم حفظ الإعدادات', 'Settings saved'), 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function exportBackup() {
    setBusy(true);
    try {
      const payload = await api.backup.exportJson();
      const result = await api.dialog.saveFile({
        defaultName: `nabd-backup-${todayISO()}.json`,
        content: JSON.stringify(payload, null, 2),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (result.saved) toast.push(`${L('تم حفظ النسخة', 'Backup saved')}: ${result.path}`, 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv(kind: 'patients' | 'invoices' | 'payments') {
    setBusy(true);
    try {
      const file = await api.backup.exportCsv(kind);
      const result = await api.dialog.saveFile({ defaultName: file.filename, content: file.content, filters: [{ name: 'CSV', extensions: ['csv'] }] });
      if (result.saved) toast.push(`${L('تم حفظ الملف', 'File saved')}: ${result.path}`, 'ok');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function pickBackup() {
    setBusy(true);
    try {
      const opened = await api.dialog.openJson();
      if (!opened.opened || !opened.payload) { if (opened.error) toast.push(opened.error, 'err'); return; }
      const check = await api.backup.validate(opened.payload);
      setImportState({ payload: opened.payload, path: opened.path || '', counts: check.summary.counts, errors: check.errors });
      if (check.ok) setConfirmImport(true);
      else toast.push(L('الملف غير صالح — لم يتم تغيير أي بيانات', 'Invalid file — nothing was changed'), 'err');
    } catch (error: any) {
      toast.push(error.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!importState) return;
    setBusy(true);
    try {
      const result = await api.backup.importJson(importState.payload);
      setConfirmImport(false);
      setImportState(null);
      await reloadAll();
      toast.push(L('تم استيراد النسخة بنجاح. نسخة من بياناتك السابقة محفوظة.', 'Backup imported. A snapshot of the previous data was saved.'), 'ok');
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
          <h2 style={{ fontSize: 22 }}>{L('إعدادات العيادة', 'Clinic settings')}</h2>
          <p className="muted small">{L('تظهر هذه البيانات في الفواتير والروشتات المطبوعة.', 'These details appear on printed invoices and prescriptions.')}</p>
        </div>
        <Button variant="primary" onClick={save} disabled={busy}>{busy ? <span className="spinner" /> : null}{L('حفظ الإعدادات', 'Save settings')}</Button>
      </div>

      <div className="grid-1-1">
        <Card>
          <CardHead title={L('بيانات العيادة', 'Clinic identity')} />
          <div className="card-body form-grid">
            <Field label={L('اسم العيادة (عربي)', 'Clinic name (Arabic)')}><input className="input" value={form.clinic_name_ar} onChange={(event) => set('clinic_name_ar', event.target.value)} /></Field>
            <Field label={L('اسم العيادة (إنجليزي)', 'Clinic name (English)')}><input className="input" value={form.clinic_name_en} onChange={(event) => set('clinic_name_en', event.target.value)} dir="ltr" /></Field>
            <Field label={L('الهاتف', 'Phone')}><input className="input" value={form.clinic_phone} onChange={(event) => set('clinic_phone', event.target.value)} dir="ltr" /></Field>
            <Field label={L('العنوان (عربي)', 'Address (Arabic)')}><input className="input" value={form.clinic_address_ar} onChange={(event) => set('clinic_address_ar', event.target.value)} /></Field>
            <Field label={L('العنوان (إنجليزي)', 'Address (English)')}><input className="input" value={form.clinic_address_en} onChange={(event) => set('clinic_address_en', event.target.value)} dir="ltr" /></Field>
            <Field label={L('العملة', 'Currency')}>
              <select className="select" value={form.currency} onChange={(event) => set('currency', event.target.value)}>
                {Object.keys(CURRENCIES).map((code) => <option key={code} value={code}>{code} — {CURRENCIES[code][lang]}</option>)}
              </select>
            </Field>
            <Field label={L('نسبة الضريبة الافتراضية %', 'Default tax rate %')}><input className="input" type="number" min={0} max={100} value={form.tax_rate} onChange={(event) => set('tax_rate', Number(event.target.value))} dir="ltr" /></Field>
            <Field label={L('لغة الواجهة', 'Interface language')}>
              <select className="select" value={form.language} onChange={(event) => set('language', event.target.value as any)}>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </Field>
            <Field label={L('تذييل الفاتورة (عربي)', 'Invoice footer (Arabic)')} span><input className="input" value={form.invoice_footer_ar} onChange={(event) => set('invoice_footer_ar', event.target.value)} /></Field>
            <Field label={L('تذييل الفاتورة (إنجليزي)', 'Invoice footer (English)')} span><input className="input" value={form.invoice_footer_en} onChange={(event) => set('invoice_footer_en', event.target.value)} dir="ltr" /></Field>
          </div>
        </Card>

        <div className="stack">
          <Card>
            <CardHead title={L('ساعات العمل الافتراضية', 'Default working hours')} />
            <div className="card-body form-grid">
              <Field label={L('بداية اليوم', 'Day starts')}><input className="input" type="time" value={form.work_start} onChange={(event) => set('work_start', event.target.value)} dir="ltr" /></Field>
              <Field label={L('نهاية اليوم', 'Day ends')}><input className="input" type="time" value={form.work_end} onChange={(event) => set('work_end', event.target.value)} dir="ltr" /></Field>
              <Field label={L('مدة الموعد الافتراضية (دقيقة)', 'Default slot (min)')}><input className="input" type="number" min={5} max={120} step={5} value={form.slot_minutes} onChange={(event) => set('slot_minutes', Number(event.target.value))} dir="ltr" /></Field>
            </div>
          </Card>

          <Card>
            <CardHead title={L('النسخ الاحتياطي والتصدير', 'Backup & export')} sub={L('كل شيء محلي على جهازك', 'everything stays on this device')} />
            <div className="card-body stack" style={{ gap: 12 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <Button icon={<IconDownload size={15} />} onClick={exportBackup} disabled={busy}>{L('نسخة كاملة JSON', 'Full JSON backup')}</Button>
                <Button icon={<IconUpload size={15} />} onClick={pickBackup} disabled={busy}>{L('استيراد نسخة', 'Restore backup')}</Button>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <Button size="sm" variant="ghost" onClick={() => exportCsv('patients')} disabled={busy}>{L('CSV المرضى', 'Patients CSV')}</Button>
                <Button size="sm" variant="ghost" onClick={() => exportCsv('invoices')} disabled={busy}>{L('CSV الفواتير', 'Invoices CSV')}</Button>
                <Button size="sm" variant="ghost" onClick={() => exportCsv('payments')} disabled={busy}>{L('CSV الدفعات', 'Payments CSV')}</Button>
              </div>
              <div className="small muted row" style={{ gap: 6, alignItems: 'flex-start' }}>
                <IconCheckCircle size={15} />
                <span>{L('الاستيراد يتم التحقق منه على قاعدة مؤقتة أولًا، ويأخذ نسخة من بياناتك الحالية قبل الاستبدال.', 'Imports are validated on a throwaway database first, and your current data is snapshotted before any replacement.')}</span>
              </div>
              {importState && !importState.errors.length ? (
                <div className="small">
                  <div className="strong">{L('جاهز للاستيراد', 'Ready to import')}</div>
                  <div className="muted">{Object.entries(importState.counts).map(([table, count]) => `${table}: ${count}`).join(' · ')}</div>
                </div>
              ) : null}
              {importState && importState.errors.length ? (
                <div className="small" style={{ color: 'var(--red)' }}>
                  <div className="strong row" style={{ gap: 6 }}><IconAlert size={14} />{L('أخطاء في الملف', 'File errors')}</div>
                  <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                    {importState.errors.slice(0, 6).map((error, index) => <li key={index}>{error}</li>)}
                  </ul>
                </div>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHead title={L('معلومات النظام', 'System info')} />
            <div className="card-body">
              {info.data ? (
                <KeyValue items={[
                  { label: L('الإصدار', 'Version'), value: info.data.version },
                  { label: L('قاعدة البيانات', 'Database'), value: <span className="mono tiny" style={{ wordBreak: 'break-all' }}>{info.data.dbPath}</span> },
                  { label: 'Electron', value: info.data.electron },
                  { label: 'Chromium', value: info.data.chrome },
                  { label: 'Node', value: info.data.node },
                ]} />
              ) : <Loading />}
              <Button size="sm" variant="ghost" icon={<IconBuilding size={14} />} style={{ marginTop: 10 }} onClick={() => api.app.openDataFolder()}>{L('فتح مجلد البيانات', 'Open data folder')}</Button>
            </div>
          </Card>
        </div>
      </div>

      {confirmImport && importState ? (
        <ConfirmDialog
          title={L('استيراد النسخة الاحتياطية؟', 'Restore this backup?')}
          message={
            <div className="stack" style={{ gap: 8 }}>
              <div>{L('سيتم استبدال كل البيانات الحالية ببيانات هذا الملف. يتم حفظ نسخة من بياناتك الحالية تلقائيًا قبل الاستبدال.', 'All current data will be replaced by this file. A snapshot of your current data is saved first.')}</div>
              <div className="small muted">{Object.entries(importState.counts).map(([table, count]) => `${table}: ${count}`).join(' · ')}</div>
            </div>
          }
          confirmLabel={L('استيراد', 'Import')}
          cancelLabel={L('إلغاء', 'Cancel')}
          busy={busy}
          onConfirm={runImport}
          onCancel={() => { setConfirmImport(false); setImportState(null); }}
        />
      ) : null}
    </div>
  );
}
