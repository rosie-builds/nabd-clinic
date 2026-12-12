import type { Invoice, Lang, Settings, Visit } from './types';
import { formatDate, formatDateTime, money } from './format';
import { methodLabel } from './i18n';

function fontBase() {
  const href = window.location.href.split('#')[0];
  return href.replace(/index\.html$/, '').replace(/\/$/, '') + '/fonts/';
}

function shell(title: string, dir: 'rtl' | 'ltr', body: string) {
  const base = fontBase();
  return `<!doctype html><html lang="${dir === 'rtl' ? 'ar' : 'en'}" dir="${dir}"><head><meta charset="utf-8"><title>${title}</title>
<style>
  @font-face { font-family: 'PlexAr'; font-weight: 400; src: url('${base}IBMPlexSansArabic-400-ar.woff2') format('woff2'); }
  @font-face { font-family: 'PlexAr'; font-weight: 500; src: url('${base}IBMPlexSansArabic-500-ar.woff2') format('woff2'); }
  @font-face { font-family: 'PlexAr'; font-weight: 600; src: url('${base}IBMPlexSansArabic-600-ar.woff2') format('woff2'); }
  @font-face { font-family: 'PlexAr'; font-weight: 700; src: url('${base}IBMPlexSansArabic-700-ar.woff2') format('woff2'); }
  @font-face { font-family: 'Messiri'; font-weight: 600; src: url('${base}ElMessiri-600-ar.woff2') format('woff2'); }
  @font-face { font-family: 'Messiri'; font-weight: 700; src: url('${base}ElMessiri-700-ar.woff2') format('woff2'); }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'PlexAr', 'Segoe UI', Tahoma, sans-serif; color: #14213a; font-size: 12.5px; line-height: 1.65; background: #fff; }
  .sheet { padding: 30px 34px 26px; max-width: 780px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #2456a6; padding-bottom: 14px; }
  .clinic { display: flex; gap: 12px; align-items: center; }
  .mark { width: 44px; height: 44px; border-radius: 12px; background: #2456a6; color: #fff; display: grid; place-items: center; font-family: 'Messiri'; font-size: 22px; font-weight: 700; }
  .clinic h1 { margin: 0; font-family: 'Messiri'; font-size: 22px; font-weight: 700; color: #14213a; }
  .clinic .sub { font-size: 10.5px; color: #6d7c94; margin-top: 2px; }
  .doc-title { text-align: end; }
  .doc-title .kind { font-family: 'Messiri'; font-size: 19px; color: #2456a6; font-weight: 700; }
  .doc-title .meta { font-size: 10.5px; color: #6d7c94; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin: 16px 0; }
  .box { border: 1px solid #e4e9f2; border-radius: 10px; padding: 10px 12px; }
  .box h4 { margin: 0 0 4px; font-size: 10px; letter-spacing: .6px; text-transform: uppercase; color: #6d7c94; font-weight: 600; }
  .box .big { font-size: 14px; font-weight: 600; }
  .box .line { font-size: 11px; color: #35455f; }
  .section { margin-top: 16px; }
  .section h4 { margin: 0 0 6px; font-size: 10px; letter-spacing: .6px; text-transform: uppercase; color: #6d7c94; font-weight: 600; }
  .rx-symbol { font-family: 'Messiri'; font-size: 24px; color: #2456a6; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; }
  .rx-table th { text-align: start; font-size: 10px; color: #6d7c94; font-weight: 600; padding: 6px 8px; border-bottom: 1px solid #e4e9f2; }
  .rx-table td { padding: 8px; border-bottom: 1px dashed #e4e9f2; vertical-align: top; }
  .rx-table td.drug { font-weight: 600; }
  .muted { color: #6d7c94; }
  .foot { margin-top: 26px; padding-top: 10px; border-top: 1px solid #e4e9f2; display: flex; justify-content: space-between; font-size: 10px; color: #6d7c94; }
  .sign { margin-top: 34px; display: flex; justify-content: space-between; gap: 40px; }
  .sign div { flex: 1; border-top: 1px solid #b9c4d6; padding-top: 6px; font-size: 10.5px; color: #6d7c94; text-align: center; }
  .items th { text-align: start; font-size: 10.5px; color: #6d7c94; padding: 8px 10px; background: #f6f8fc; border-bottom: 1px solid #e4e9f2; }
  .items td { padding: 9px 10px; border-bottom: 1px solid #eef2f8; }
  .items td.end, .items th.end { text-align: end; }
  .totals { width: 300px; margin-inline-start: auto; margin-top: 10px; }
  .totals .row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12px; }
  .totals .grand { border-top: 1.5px solid #14213a; margin-top: 4px; padding-top: 7px; font-weight: 700; font-size: 14px; }
  .stamp { display: inline-block; border: 1.5px solid #0d9686; color: #0d7c6f; border-radius: 6px; padding: 2px 10px; font-weight: 700; font-size: 11px; letter-spacing: .5px; }
  .stamp.due { border-color: #b93a2c; color: #b93a2c; }
  @page { size: A4; margin: 12mm; }
</style></head><body><div class="sheet">${body}</div></body></html>`;
}

function clinicHeader(settings: Settings, lang: Lang, title: string, subtitle: string) {
  const name = lang === 'ar' ? settings.clinic_name_ar : settings.clinic_name_en;
  const alt = lang === 'ar' ? settings.clinic_name_en : settings.clinic_name_ar;
  const address = lang === 'ar' ? settings.clinic_address_ar : settings.clinic_address_en;
  return `<div class="head">
    <div class="clinic">
      <div class="mark">ن</div>
      <div>
        <h1>${name}</h1>
        <div class="sub">${alt}${address ? ' · ' + address : ''}${settings.clinic_phone ? ' · ' + settings.clinic_phone : ''}</div>
      </div>
    </div>
    <div class="doc-title">
      <div class="kind">${title}</div>
      <div class="meta">${subtitle}</div>
    </div>
  </div>`;
}

export function buildPrescriptionHtml(visit: Visit, settings: Settings, lang: Lang) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const vitals = typeof visit.vitals === 'string' ? {} : visit.vitals || {};
  const items = visit.prescription || [];
  const body = `
    ${clinicHeader(settings, lang, L('روشتة طبية', 'Prescription'), `${visit.doctor_name} · ${formatDateTime(visit.visited_at, lang)}`)}
    <div class="grid">
      <div class="box">
        <h4>${L('المريض', 'Patient')}</h4>
        <div class="big">${visit.patient_name}</div>
        <div class="line">${visit.patient_code} · ${visit.patient_phone || '—'}</div>
      </div>
      <div class="box">
        <h4>${L('الطبيب المعالج', 'Treating doctor')}</h4>
        <div class="big">${visit.doctor_name}</div>
        <div class="line">${formatDate(visit.visited_at, lang, { weekday: true })}</div>
      </div>
    </div>
    <div class="grid">
      <div class="box">
        <h4>${L('الشكوى', 'Complaint')}</h4>
        <div class="line">${visit.chief_complaint || '—'}</div>
      </div>
      <div class="box">
        <h4>${L('التشخيص', 'Diagnosis')}</h4>
        <div class="big">${visit.diagnosis || '—'}</div>
      </div>
    </div>
    ${vitals.bp || vitals.temp || vitals.pulse || vitals.weight ? `
    <div class="section">
      <h4>${L('العلامات الحيوية', 'Vitals')}</h4>
      <div class="line">${[
        vitals.bp ? `${L('الضغط', 'BP')}: ${vitals.bp}` : '',
        vitals.temp ? `${L('الحرارة', 'Temp')}: ${vitals.temp}` : '',
        vitals.pulse ? `${L('النبض', 'Pulse')}: ${vitals.pulse}` : '',
        vitals.weight ? `${L('الوزن', 'Weight')}: ${vitals.weight}` : '',
      ].filter(Boolean).join('  ·  ')}</div>
    </div>` : ''}
    <div class="section">
      <div class="rx-symbol">℞</div>
      <table class="rx-table">
        <thead><tr>
          <th style="width:34%">${L('الدواء', 'Medication')}</th>
          <th style="width:18%">${L('الجرعة', 'Dose')}</th>
          <th style="width:20%">${L('التكرار', 'Frequency')}</th>
          <th style="width:12%">${L('المدة', 'Duration')}</th>
          <th>${L('ملاحظات', 'Notes')}</th>
        </tr></thead>
        <tbody>
          ${items.map((item) => `<tr>
            <td class="drug">${item.drug}</td>
            <td>${item.dose || '—'}</td>
            <td>${item.frequency || '—'}</td>
            <td>${item.duration_days ? `${item.duration_days} ${L('يوم', 'days')}` : '—'}</td>
            <td class="muted">${item.instructions || ''}</td>
          </tr>`).join('') || `<tr><td colspan="5" class="muted">${L('لا توجد أدوية مسجلة', 'No medications recorded')}</td></tr>`}
        </tbody>
      </table>
    </div>
    ${visit.notes ? `<div class="section"><h4>${L('ملاحظات', 'Notes')}</h4><div>${visit.notes}</div></div>` : ''}
    ${visit.follow_up_date ? `<div class="section"><h4>${L('موعد المتابعة', 'Follow-up')}</h4><div>${formatDate(visit.follow_up_date, lang, { weekday: true })}</div></div>` : ''}
    <div class="sign"><div>${L('توقيع الطبيب', 'Doctor signature')}</div><div>${L('ختم العيادة', 'Clinic stamp')}</div></div>
    <div class="foot"><span>${lang === 'ar' ? settings.invoice_footer_ar : settings.invoice_footer_en}</span><span>${visit.patient_code} · ${formatDate(visit.visited_at, lang)}</span></div>
  `;
  return shell(lang === 'ar' ? 'روشتة' : 'Prescription', dir, body);
}

export function buildInvoiceHtml(invoice: Invoice, settings: Settings, lang: Lang) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const items = invoice.items || [];
  const remaining = Math.max(invoice.total - invoice.paid, 0);
  const body = `
    ${clinicHeader(settings, lang, L('فاتورة', 'Invoice'), `${invoice.number} · ${formatDate(invoice.issued_at, lang, { weekday: true })}`)}
    <div class="grid">
      <div class="box">
        <h4>${L('الفاتورة إلى', 'Billed to')}</h4>
        <div class="big">${invoice.patient_name}</div>
        <div class="line">${invoice.patient_code} · ${invoice.patient_phone || '—'}</div>
      </div>
      <div class="box">
        <h4>${L('الطبيب', 'Doctor')}</h4>
        <div class="big">${invoice.doctor_name || '—'}</div>
        <div class="line">${invoice.visit ? `${L('زيارة', 'Visit')} #${invoice.visit.id} · ${formatDate(invoice.visit.visited_at, lang, { short: true })}` : L('فاتورة خدمات', 'Services invoice')}</div>
      </div>
    </div>
    <div class="section">
      <table class="items">
        <thead><tr><th>${L('البيان', 'Description')}</th><th class="end" style="width:70px">${L('الكمية', 'Qty')}</th><th class="end" style="width:110px">${L('السعر', 'Price')}</th><th class="end" style="width:120px">${L('الإجمالي', 'Amount')}</th></tr></thead>
        <tbody>
          ${items.map((item) => `<tr><td>${item.description}</td><td class="end">${item.qty}</td><td class="end">${money(item.unit_price, settings.currency, lang)}</td><td class="end">${money(item.qty * item.unit_price, settings.currency, lang)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="totals">
        <div class="row"><span class="muted">${L('المجموع', 'Subtotal')}</span><span>${money(invoice.subtotal, settings.currency, lang)}</span></div>
        ${invoice.discount ? `<div class="row"><span class="muted">${L('خصم', 'Discount')}</span><span>−${money(invoice.discount, settings.currency, lang)}</span></div>` : ''}
        ${invoice.tax_amount ? `<div class="row"><span class="muted">${L('ضريبة', 'Tax')} (${invoice.tax_rate}%)</span><span>${money(invoice.tax_amount, settings.currency, lang)}</span></div>` : ''}
        <div class="row grand"><span>${L('الإجمالي', 'Total')}</span><span>${money(invoice.total, settings.currency, lang)}</span></div>
        <div class="row"><span class="muted">${L('المدفوع', 'Paid')}</span><span>${money(invoice.paid, settings.currency, lang)}</span></div>
        <div class="row"><span class="muted">${L('المتبقي', 'Balance')}</span><span>${money(remaining, settings.currency, lang)}</span></div>
      </div>
    </div>
    <div class="section">
      <span class="stamp ${invoice.status === 'paid' ? '' : 'due'}">${invoice.status === 'paid' ? L('مدفوعة بالكامل', 'PAID') : invoice.status === 'partial' ? L('مدفوعة جزئيًا', 'PARTIALLY PAID') : L('غير مدفوعة', 'UNPAID')}</span>
    </div>
    ${invoice.payments && invoice.payments.length ? `<div class="section"><h4>${L('الدفعات', 'Payments')}</h4>
      <table class="items"><thead><tr><th>${L('التاريخ', 'Date')}</th><th>${L('الطريقة', 'Method')}</th><th class="end">${L('المبلغ', 'Amount')}</th></tr></thead>
      <tbody>${invoice.payments.map((p) => `<tr><td>${formatDateTime(p.paid_at, lang)}</td><td>${methodLabel(p.method, lang)}</td><td class="end">${money(p.amount, settings.currency, lang)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="foot"><span>${lang === 'ar' ? settings.invoice_footer_ar : settings.invoice_footer_en}</span><span>${invoice.number}</span></div>
  `;
  return shell(lang === 'ar' ? 'فاتورة' : 'Invoice', dir, body);
}
