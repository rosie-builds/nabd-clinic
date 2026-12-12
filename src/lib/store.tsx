import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { Doctor, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  clinic_name_ar: 'عيادة نبض',
  clinic_name_en: 'Nabd Clinic',
  clinic_phone: '',
  clinic_address_ar: '',
  clinic_address_en: '',
  currency: 'EGP',
  tax_rate: 0,
  work_start: '09:00',
  work_end: '21:00',
  slot_minutes: 20,
  language: 'ar',
  invoice_footer_ar: '',
  invoice_footer_en: '',
};

type StoreValue = {
  settings: Settings;
  doctors: Doctor[];
  loading: boolean;
  refreshSettings: () => Promise<void>;
  refreshDoctors: () => Promise<void>;
  reloadAll: () => Promise<void>;
};

const StoreContext = createContext<StoreValue>({
  settings: DEFAULT_SETTINGS,
  doctors: [],
  loading: true,
  refreshSettings: async () => {},
  refreshDoctors: async () => {},
  reloadAll: async () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    const next = await api.settings.get();
    setSettings(next);
  }, []);

  const refreshDoctors = useCallback(async () => {
    const next = await api.doctors.list({ includeInactive: true });
    setDoctors(next);
  }, []);

  const reloadAll = useCallback(async () => {
    await Promise.all([refreshSettings(), refreshDoctors()]);
  }, [refreshSettings, refreshDoctors]);

  useEffect(() => {
    let alive = true;
    Promise.all([api.settings.get(), api.doctors.list({ includeInactive: true })])
      .then(([nextSettings, nextDoctors]) => {
        if (!alive) return;
        setSettings(nextSettings);
        setDoctors(nextDoctors);
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const value = useMemo(() => ({ settings, doctors, loading, refreshSettings, refreshDoctors, reloadAll }), [settings, doctors, loading, refreshSettings, refreshDoctors, reloadAll]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
