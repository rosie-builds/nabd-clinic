import type { Doctor, Invoice, Paged, Patient, PatientDetail, Settings, Visit, Appointment, DashboardData } from './types';

const c = (window as any).clinic;

export const isElectron = Boolean(c);

export const api = {
  app: {
    info: () => c.app.info() as Promise<{ version: string; dbPath: string; dataDir: string; platform: string; electron: string; chrome: string; node: string }>,
    openDataFolder: () => c.app.openDataFolder(),
  },
  settings: {
    get: () => c.settings.get() as Promise<Settings>,
    save: (payload: Partial<Settings>) => c.settings.save(payload) as Promise<Settings>,
  },
  doctors: {
    list: (opts?: { includeInactive?: boolean }) => c.doctors.list(opts) as Promise<Doctor[]>,
    get: (id: number) => c.doctors.get(id) as Promise<Doctor>,
    create: (payload: Partial<Doctor>) => c.doctors.create(payload) as Promise<Doctor>,
    update: (id: number, payload: Partial<Doctor>) => c.doctors.update(id, payload) as Promise<Doctor>,
    remove: (id: number) => c.doctors.remove(id) as Promise<{ deleted: boolean; deactivated: boolean }>,
  },
  patients: {
    list: (opts: { q?: string; page?: number; pageSize?: number; doctorId?: number | null; sort?: string }) =>
      c.patients.list(opts) as Promise<Paged<Patient>>,
    get: (id: number) => c.patients.get(id) as Promise<PatientDetail>,
    create: (payload: Partial<Patient>) => c.patients.create(payload) as Promise<PatientDetail>,
    update: (id: number, payload: Partial<Patient>) => c.patients.update(id, payload) as Promise<PatientDetail>,
    remove: (id: number) => c.patients.remove(id) as Promise<{ deleted: boolean }>,
    visits: (id: number, limit?: number) => c.patients.visits(id, limit) as Promise<Array<{ id: number; visited_at: string; diagnosis: string; chief_complaint: string; fee: number; doctor_name: string; rx_count: number }>>,
    appointments: (id: number, limit?: number) => c.patients.appointments(id, limit) as Promise<Array<{ id: number; starts_at: string; status: string; duration_min: number; reason: string; doctor_name: string }>>,
    invoices: (id: number, limit?: number) => c.patients.invoices(id, limit) as Promise<Array<{ id: number; number: string; issued_at: string; total: number; paid: number; status: string; doctor_name: string }>>,
  },
  appointments: {
    range: (opts: { from: string; to: string; doctorId?: number | null; status?: string | null }) =>
      c.appointments.range(opts) as Promise<Appointment[]>,
    summary: (date: string) => c.appointments.summary(date) as Promise<Array<{ status: string; n: number }>>,
    get: (id: number) => c.appointments.get(id) as Promise<Appointment>,
    create: (payload: any) => c.appointments.create(payload) as Promise<Appointment>,
    update: (id: number, payload: any) => c.appointments.update(id, payload) as Promise<Appointment>,
    setStatus: (id: number, status: string) => c.appointments.setStatus(id, status) as Promise<Appointment>,
    remove: (id: number) => c.appointments.remove(id) as Promise<{ deleted: boolean }>,
    nextFree: (doctorId: number, date: string) => c.appointments.nextFree(doctorId, date) as Promise<{ starts_at: string; duration_min: number } | null>,
  },
  visits: {
    list: (opts: { q?: string; page?: number; pageSize?: number; doctorId?: number | null; from?: string | null; to?: string | null }) =>
      c.visits.list(opts) as Promise<Paged<Visit>>,
    get: (id: number) => c.visits.get(id) as Promise<Visit>,
    create: (payload: any) => c.visits.create(payload) as Promise<Visit>,
    update: (id: number, payload: any) => c.visits.update(id, payload) as Promise<Visit>,
    remove: (id: number) => c.visits.remove(id) as Promise<{ deleted: boolean }>,
  },
  invoices: {
    list: (opts: { q?: string; status?: string; from?: string | null; to?: string | null; doctorId?: number | null; page?: number; pageSize?: number }) =>
      c.invoices.list(opts) as Promise<Paged<Invoice>>,
    get: (id: number) => c.invoices.get(id) as Promise<Invoice>,
    create: (payload: any) => c.invoices.create(payload) as Promise<Invoice>,
    update: (id: number, payload: any) => c.invoices.update(id, payload) as Promise<Invoice>,
    addPayment: (id: number, payload: any) => c.invoices.addPayment(id, payload) as Promise<Invoice>,
    removePayment: (id: number) => c.invoices.removePayment(id) as Promise<Invoice>,
    remove: (id: number) => c.invoices.remove(id) as Promise<{ deleted: boolean }>,
    dailyCash: (date: string) => c.invoices.dailyCash(date) as Promise<{
      date: string;
      byMethod: Array<{ method: string; count: number; total: number }>;
      payments: Array<{ id: number; amount: number; method: string; paid_at: string; note: string; number: string; invoice_id: number; patient_name: string }>;
      issued: { count: number; total: number; paid: number };
      total: number;
    }>,
  },
  reports: {
    dashboard: (opts?: { date?: string }) => c.reports.dashboard(opts) as Promise<DashboardData>,
    visitsPerDay: (opts: { from: string; to: string }) => c.reports.visitsPerDay(opts) as Promise<Array<{ day: string; visits: number; revenue: number; new_patients: number }>>,
    revenueByDoctor: (opts: { from: string; to: string }) => c.reports.revenueByDoctor(opts) as Promise<Array<{ id: number; doctor_name: string; color: string; visits: number; revenue: number; outstanding: number }>>,
    topDiagnoses: (opts: { from: string; to: string; limit?: number }) => c.reports.topDiagnoses(opts) as Promise<Array<{ diagnosis: string; n: number }>>,
    unpaid: (opts?: { limit?: number }) => c.reports.unpaid(opts) as Promise<Array<{ id: number; number: string; issued_at: string; total: number; paid: number; status: string; patient_name: string; patient_code: string; patient_phone: string; doctor_name: string; age_days: number }>>,
    rangeSummary: (opts: { from: string; to: string }) => c.reports.rangeSummary(opts) as Promise<{ visits: number; patients: number; appointments: number; no_shows: number; invoiced: number; collected: number; new_patients: number }>,
  },
  backup: {
    exportJson: () => c.backup.exportJson() as Promise<any>,
    validate: (payload: any) => c.backup.validate(payload) as Promise<{ ok: boolean; errors: string[]; summary: { counts: Record<string, number> } }>,
    importJson: (payload: any) => c.backup.importJson(payload) as Promise<{ ok: boolean; imported: Record<string, number>; snapshot: string; integrity: string }>,
    exportCsv: (kind: 'patients' | 'invoices' | 'payments') => c.backup.exportCsv(kind) as Promise<{ filename: string; content: string }>,
  },
  dialog: {
    saveFile: (payload: { defaultName: string; content: string; filters?: Array<{ name: string; extensions: string[] }> }) =>
      c.dialog.saveFile(payload) as Promise<{ saved: boolean; path?: string }>,
    openJson: () => c.dialog.openJson() as Promise<{ opened: boolean; path?: string; payload?: any; error?: string }>,
  },
  print: {
    html: (payload: { html: string }) => c.print.html(payload) as Promise<{ printed: boolean }>,
    pdf: (payload: { html: string; outPath: string }) => c.print.pdf(payload) as Promise<{ path: string; bytes: number }>,
  },
};
