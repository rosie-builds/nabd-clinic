export type Lang = 'ar' | 'en';

export interface Doctor {
  id: number;
  name_ar: string;
  name_en: string;
  specialty_ar: string;
  specialty_en: string;
  phone: string;
  color: string;
  work_days: string;
  work_start: string;
  work_end: string;
  slot_minutes: number;
  active: number;
  upcoming?: number;
  total_visits?: number;
  today_visits?: number;
}

export interface Patient {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  phone: string;
  phone_alt: string;
  gender: 'female' | 'male';
  birth_date: string | null;
  national_id: string;
  address: string;
  allergies: string;
  chronic: string;
  notes: string;
  created_at: string;
  updated_at: string;
  visit_count: number;
  last_visit_at: string | null;
  balance: number;
}

export interface PatientDetail {
  patient: Patient;
  stats: { upcoming: number; lifetime_paid: number; open_invoices: number; next_appointment: string | null };
}

export type AppointmentStatus = 'scheduled' | 'waiting' | 'in_room' | 'done' | 'no_show' | 'cancelled';

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  starts_at: string;
  duration_min: number;
  status: AppointmentStatus;
  reason: string;
  notes: string;
  checked_in_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  patient_name: string;
  patient_name_en: string;
  patient_code: string;
  patient_phone: string;
  patient_allergies: string;
  patient_birth_date: string | null;
  doctor_name: string;
  doctor_color: string;
}

export interface PrescriptionItem {
  id?: number;
  drug: string;
  dose: string;
  frequency: string;
  duration_days: number;
  instructions: string;
  position?: number;
}

export interface InvoiceItem {
  id?: number;
  description: string;
  qty: number;
  unit_price: number;
}

export interface Payment {
  id: number;
  invoice_id: number;
  amount: number;
  method: 'cash' | 'card' | 'transfer' | 'other';
  paid_at: string;
  note: string;
}

export interface Invoice {
  id: number;
  number: string;
  patient_id: number;
  doctor_id: number | null;
  visit_id: number | null;
  issued_at: string;
  subtotal: number;
  discount: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  paid: number;
  status: 'unpaid' | 'partial' | 'paid';
  notes: string;
  patient_name: string;
  patient_name_en: string;
  patient_code: string;
  patient_phone: string;
  doctor_name: string | null;
  doctor_color: string | null;
  item_count: number;
  payment_count: number;
  items?: InvoiceItem[];
  payments?: Payment[];
  visit?: { id: number; visited_at: string; diagnosis: string; chief_complaint: string } | null;
}

export interface Visit {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_id: number | null;
  visited_at: string;
  chief_complaint: string;
  diagnosis: string;
  diagnosis_code: string;
  notes: string;
  vitals: { bp?: string; temp?: string; pulse?: string; weight?: string; height?: string } | string;
  fee: number;
  follow_up_date: string | null;
  patient_name: string;
  patient_name_en: string;
  patient_code: string;
  patient_phone: string;
  patient_allergies: string;
  patient_gender: string;
  patient_birth_date: string | null;
  doctor_name: string;
  doctor_color: string;
  rx_count: number;
  invoice_id: number | null;
  invoice_number: string | null;
  invoice_status: string | null;
  prescription?: PrescriptionItem[];
  invoice?: Invoice | null;
  patient?: Patient;
}

export interface Settings {
  clinic_name_ar: string;
  clinic_name_en: string;
  clinic_phone: string;
  clinic_address_ar: string;
  clinic_address_en: string;
  currency: string;
  tax_rate: number;
  work_start: string;
  work_end: string;
  slot_minutes: number;
  language: Lang;
  invoice_footer_ar: string;
  invoice_footer_en: string;
}

export interface DashboardData {
  date: string;
  appointments: { scheduled: number; waiting: number; in_room: number; done: number; no_show: number; cancelled: number; total: number };
  schedule: Array<{
    id: number; starts_at: string; status: AppointmentStatus; duration_min: number; reason: string;
    patient_name: string; patient_code: string; patient_allergies: string; doctor_name: string; doctor_color: string;
  }>;
  revenueToday: number;
  paymentsToday: number;
  invoicesToday: { count: number; total: number; paid: number };
  counts: { patients: number; new_patients: number; doctors: number; visits: number; visits_today: number; open_invoices: number; outstanding: number };
  trend: Array<{ day: string; visits: number; revenue: number }>;
  topDiagnoses: Array<{ diagnosis: string; n: number }>;
  unpaid: Array<{ id: number; number: string; issued_at: string; total: number; paid: number; status: string; patient_name: string; patient_code: string }>;
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  totals?: { total: number; paid: number };
}
