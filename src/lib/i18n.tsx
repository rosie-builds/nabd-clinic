import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Lang } from './types';

type I18nValue = {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  setLang: (lang: Lang) => void;
  L: (ar: string, en: string) => string;
};

const I18nContext = createContext<I18nValue>({
  lang: 'ar',
  dir: 'rtl',
  setLang: () => {},
  L: (ar) => ar,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => ((localStorage.getItem('nabd.lang') as Lang) || 'ar'));

  useEffect(() => {
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem('nabd.lang', lang);
  }, [lang]);

  const value = useMemo<I18nValue>(() => ({
    lang,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    setLang: (next) => setLangState(next),
    L: (ar, en) => (lang === 'ar' ? ar : en),
  }), [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function statusLabel(status: string, lang: Lang) {
  const map: Record<string, [string, string]> = {
    scheduled: ['محجوز', 'Booked'],
    waiting: ['بالانتظار', 'Waiting'],
    in_room: ['في الغرفة', 'In room'],
    done: ['تم', 'Done'],
    no_show: ['لم يحضر', 'No-show'],
    cancelled: ['ملغي', 'Cancelled'],
    unpaid: ['غير مدفوعة', 'Unpaid'],
    partial: ['مدفوعة جزئيًا', 'Partial'],
    paid: ['مدفوعة', 'Paid'],
  };
  return map[status] ? map[status][lang === 'ar' ? 0 : 1] : status;
}

export function statusTone(status: string) {
  const map: Record<string, string> = {
    scheduled: 'badge-muted',
    waiting: 'badge-amber',
    in_room: 'badge-blue',
    done: 'badge-teal',
    no_show: 'badge-red',
    cancelled: 'badge-muted',
    unpaid: 'badge-red',
    partial: 'badge-amber',
    paid: 'badge-teal',
  };
  return map[status] || 'badge-muted';
}

export function methodLabel(method: string, lang: Lang) {
  const map: Record<string, [string, string]> = {
    cash: ['نقدي', 'Cash'],
    card: ['بطاقة', 'Card'],
    transfer: ['تحويل', 'Transfer'],
    other: ['أخرى', 'Other'],
  };
  return map[method] ? map[method][lang === 'ar' ? 0 : 1] : method;
}

export function genderLabel(gender: string, lang: Lang) {
  if (gender === 'male') return lang === 'ar' ? 'ذكر' : 'Male';
  return lang === 'ar' ? 'أنثى' : 'Female';
}
