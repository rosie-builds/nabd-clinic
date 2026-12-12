import type { Lang } from './types';

export const CURRENCIES: Record<string, { ar: string; en: string }> = {
  EGP: { ar: 'ج.م', en: 'EGP' },
  SAR: { ar: 'ر.س', en: 'SAR' },
  AED: { ar: 'د.إ', en: 'AED' },
  USD: { ar: '$', en: 'USD' },
  EUR: { ar: '€', en: 'EUR' },
};

export function money(amount: number | null | undefined, currency = 'EGP', lang: Lang = 'ar') {
  const value = Number(amount) || 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
  const symbol = (CURRENCIES[currency] || CURRENCIES.EGP)[lang];
  return lang === 'ar' ? `${formatted} ${symbol}` : `${symbol} ${formatted}`;
}

export function number(value: number | null | undefined) {
  return new Intl.NumberFormat('en-US').format(Number(value) || 0);
}

export function percent(value: number) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const pad = (n: number) => String(n).padStart(2, '0');

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function nowLocal(): string {
  const d = new Date();
  return `${todayISO()}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseISO(iso: string): Date {
  const [datePart, timePart = '00:00'] = String(iso).replace(' ', 'T').split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfWeekISO(iso: string): string {
  const d = parseISO(iso);
  const day = d.getDay(); // 0 = Sunday
  const diff = (day + 1) % 7; // week starts Saturday
  d.setDate(d.getDate() - diff);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDate(iso: string | null | undefined, lang: Lang, opts: { weekday?: boolean; short?: boolean; year?: boolean } = {}) {
  if (!iso) return '—';
  const d = parseISO(iso);
  const months = lang === 'ar' ? AR_MONTHS : EN_MONTHS;
  const weekday = lang === 'ar' ? AR_DAYS[d.getDay()] : EN_DAYS[d.getDay()];
  const showYear = opts.year !== false;
  const datePart = opts.short ? `${d.getDate()} ${months[d.getMonth()]}` : `${d.getDate()} ${months[d.getMonth()]}${showYear ? ' ' + d.getFullYear() : ''}`;
  return opts.weekday ? `${weekday}، ${datePart}` : datePart;
}

export function formatTime(iso: string | null | undefined, lang: Lang) {
  if (!iso) return '—';
  const d = parseISO(iso);
  const hours24 = d.getHours();
  const minutes = d.getMinutes();
  if (lang === 'ar') {
    const suffix = hours24 < 12 ? 'ص' : 'م';
    const h12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    return `${h12}:${pad(minutes)} ${suffix}`;
  }
  const suffix = hours24 < 12 ? 'AM' : 'PM';
  const h12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${h12}:${pad(minutes)} ${suffix}`;
}

export function formatDateTime(iso: string, lang: Lang) {
  return `${formatDate(iso, lang, { short: true })} · ${formatTime(iso, lang)}`;
}

export function weekdayShort(index: number, lang: Lang) {
  const days = lang === 'ar' ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[index] || '';
}

export function ageLabel(birthDate: string | null | undefined, lang: Lang) {
  if (!birthDate) return '—';
  const birth = parseISO(birthDate);
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years <= 0) return lang === 'ar' ? `${rest} شهر` : `${rest} mo`;
  if (years < 3 && rest > 0) return lang === 'ar' ? `${years} سنة و${rest} شهر` : `${years}y ${rest}m`;
  return lang === 'ar' ? `${years} سنة` : `${years} yrs`;
}

export function relativeDay(iso: string, lang: Lang) {
  const target = iso.slice(0, 10);
  const today = todayISO();
  if (target === today) return lang === 'ar' ? 'اليوم' : 'Today';
  if (target === addDaysISO(today, -1)) return lang === 'ar' ? 'أمس' : 'Yesterday';
  if (target === addDaysISO(today, 1)) return lang === 'ar' ? 'غدًا' : 'Tomorrow';
  return formatDate(iso, lang, { short: true });
}

export function initials(name: string) {
  const parts = String(name || '').replace(/^د\.\s*/, '').trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0] || '').join('');
}

export function minutesFromTime(hhmm: string) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function timeFromMinutes(total: number) {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export function to12h(hhmm: string, lang: Lang) {
  const [h, m] = hhmm.split(':').map(Number);
  if (lang === 'ar') {
    const suffix = h < 12 ? 'ص' : 'م';
    return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${suffix}`;
  }
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${suffix}`;
}

export function parseAmount(text: string) {
  const value = Number(String(text).replace(/[^\d.-]/g, ''));
  return Number.isFinite(value) ? value : 0;
}
