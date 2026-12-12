'use strict';

/**
 * Deterministic demo data for screenshots and manual testing.
 * Everything is generated from a fixed seed so runs are reproducible.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FEMALE = ['مريم', 'فاطمة', 'سلمى', 'نور', 'هبة', 'ياسمين', 'دينا', 'أمنية', 'رنا', 'شيماء', 'منى', 'سارة', 'مي', 'نهال', 'إيمان', 'عبير', 'رقية', 'جميلة', 'هدى', 'أميرة', 'دعاء', 'بسمة', 'إسراء', 'ولاء', 'رحمة', 'ملك', 'حبيبة', 'جنى'];
const MALE = ['أحمد', 'محمد', 'محمود', 'يوسف', 'كريم', 'عمر', 'حسن', 'طارق', 'شريف', 'إسلام', 'مصطفى', 'إبراهيم', 'خالد', 'سامح', 'أيمن', 'زياد', 'هشام', 'وليد', 'عمرو', 'رامي', 'سيف', 'معاذ', 'أنس', 'بلال', 'فارس', 'عادل', 'نادر', 'مروان'];
const FAMILY = ['عبد الرحمن', 'الشاذلي', 'منصور', 'رشدي', 'فتحي', 'الجندي', 'سعيد', 'عبد الله', 'الشرقاوي', 'حجازي', 'النجار', 'الخولي', 'مرسي', 'سليمان', 'عوض', 'الشامي', 'بدر', 'قاسم', 'زكي', 'فؤاد', 'لطفي', 'غانم', 'صابر', 'عادل', 'سليم', 'الديب', 'عزت'];

const DOCTORS = [
  { name_ar: 'د. هالة منصور', name_en: 'Dr. Hala Mansour', specialty_ar: 'نساء وتوليد', specialty_en: 'Obstetrics & Gynecology', color: '#2456A6', work_days: '0,1,2,3,4', work_start: '10:00', work_end: '18:00', slot: 20 },
  { name_ar: 'د. كريم الشاذلي', name_en: 'Dr. Karim El-Shazly', specialty_ar: 'باطنة', specialty_en: 'Internal Medicine', color: '#0E9F8E', work_days: '0,1,2,3,4,6', work_start: '09:00', work_end: '17:00', slot: 15 },
  { name_ar: 'د. سلمى عبد الرحمن', name_en: 'Dr. Salma Abdelrahman', specialty_ar: 'أطفال', specialty_en: 'Pediatrics', color: '#7A5AF8', work_days: '0,2,3,4,6', work_start: '12:00', work_end: '20:00', slot: 15 },
  { name_ar: 'د. عمر فتحي', name_en: 'Dr. Omar Fathy', specialty_ar: 'قلب وأوعية', specialty_en: 'Cardiology', color: '#C8811A', work_days: '1,3,4,6', work_start: '10:00', work_end: '16:00', slot: 30 },
  { name_ar: 'د. نهى رشدي', name_en: 'Dr. Noha Roshdy', specialty_ar: 'جلدية', specialty_en: 'Dermatology', color: '#C2417F', work_days: '0,1,2,5,6', work_start: '14:00', work_end: '21:00', slot: 20 },
  { name_ar: 'د. يوسف الجندي', name_en: 'Dr. Youssef El-Gendy', specialty_ar: 'عظام', specialty_en: 'Orthopedics', color: '#4C6B8A', work_days: '1,2,4,6', work_start: '09:00', work_end: '15:00', slot: 25 },
];

const DIAGNOSES = {
  'نساء وتوليد': ['التهابات مهبلية', 'تكيس المبايض', 'متابعة حمل', 'اضطراب الدورة الشهرية', 'نزيف رحمي', 'أنيميا الحمل'],
  'باطنة': ['ارتفاع ضغط الدم', 'السكري النوع الثاني', 'التهاب المعدة', 'اضطراب الغدة الدرقية', 'أنيميا نقص الحديد', 'القولون العصبي'],
  'أطفال': ['التهاب الحلق', 'التهاب الأذن الوسطى', 'نزلة معوية', 'حساسية جلدية', 'التهاب شعبي', 'ارتفاع درجة الحرارة'],
  'قلب وأوعية': ['ارتفاع ضغط الدم', 'قصور الشريان التاجي', 'اضطراب نظم القلب', 'فشل قلبي مزمن', 'ارتفاع الكوليسترول'],
  'جلدية': ['حب الشباب', 'التهاب الجلد التأتبي', 'الصدفية', 'فطريات جلدية', 'تساقط الشعر'],
  'عظام': ['التهاب المفاصل', 'تمزق الأربطة', 'آلام أسفل الظهر', 'التهاب الأوتار', 'خشونة الركبة'],
};

const COMPLAINTS = {
  'نساء وتوليد': ['متابعة نتائج التحاليل', 'ألم أسفل البطن', 'تأخر الدورة', 'متابعة حمل في الأسبوع ٢٤'],
  'باطنة': ['صداع ودوخة', 'عطش شديد وتبول متكرر', 'حرقان في المعدة', 'إرهاق عام'],
  'أطفال': ['حرارة منذ يومين', 'كحة وسيلان أنف', 'ألم في الأذن', 'إسهال وقيء'],
  'قلب وأوعية': ['ضيق نفس عند المجهود', 'خفقان متكرر', 'ألم في الصدر', 'متابعة ضغط الدم'],
  'جلدية': ['طفح جلدي وحكة', 'حبوب في الوجه', 'تساقط شعر حديث', 'قشور في فروة الرأس'],
  'عظام': ['ألم في الركبة', 'ألم أسفل الظهر', 'التواء في الكاحل', 'تنميل في اليد'],
};

const DRUGS = [
  ['باراسيتامول 500 مجم', 'قرص'], ['إيبوبروفين 400 مجم', 'قرص'], ['أموكسيسيلين 500 مجم', 'كبسولة'],
  ['أوميبرازول 20 مجم', 'كبسولة'], ['ميتفورمين 500 مجم', 'قرص'], ['أملوديبين 5 مجم', 'قرص'],
  ['لوراتادين 10 مجم', 'قرص'], ['سالبوتامول بخاخ', 'بخة'], ['فيتامين د 50000 وحدة', 'كبسولة'],
  ['حديد 200 مجم', 'قرص'], ['كلوتريمازول كريم', 'كريم'], ['ديكلوفيناك جل', 'جل'],
  ['أوندانسيترون 4 مجم', 'قرص'], ['سيفترياكسون 1 جم', 'فيال'],
];
const FREQUENCIES = ['مرة يوميًا', 'مرتين يوميًا', '٣ مرات يوميًا', 'كل ٨ ساعات', 'عند اللزوم'];
const METHODS = ['cash', 'cash', 'cash', 'card', 'card', 'transfer'];
const ALLERGIES = ['بنسلين', 'أسبرين', 'مكسرات', 'غبار', 'سلفا', 'لاكتوز'];
const CHRONIC = ['ارتفاع ضغط الدم', 'السكري النوع الثاني', 'ربو شعبي', 'أنيميا مزمنة'];

const pad = (n, w = 2) => String(n).padStart(w, '0');
const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const money = (n) => Math.round(n * 100) / 100;

function seedDemo(db, options = {}) {
  const patientCount = options.patients ?? 340;
  const historyDays = options.historyDays ?? 120;
  const futureDays = options.futureDays ?? 14;
  const rand = mulberry32(options.seed ?? 20261212);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

  const insertDoctor = db.prepare(`INSERT INTO doctors (name_ar,name_en,specialty_ar,specialty_en,phone,color,work_days,work_start,work_end,slot_minutes,active)
    VALUES (@name_ar,@name_en,@specialty_ar,@specialty_en,@phone,@color,@work_days,@work_start,@work_end,@slot_minutes,1)`);
  const insertPatient = db.prepare(`INSERT INTO patients (code,name_ar,name_en,phone,phone_alt,gender,birth_date,national_id,address,allergies,chronic,notes,created_at)
    VALUES (@code,@name_ar,@name_en,@phone,@phone_alt,@gender,@birth_date,@national_id,@address,@allergies,@chronic,@notes,@created_at)`);
  const insertAppt = db.prepare(`INSERT INTO appointments (patient_id,doctor_id,starts_at,duration_min,status,reason,notes,checked_in_at,started_at,finished_at,created_at)
    VALUES (@patient_id,@doctor_id,@starts_at,@duration_min,@status,@reason,@notes,@checked_in_at,@started_at,@finished_at,@created_at)`);
  const insertVisit = db.prepare(`INSERT INTO visits (patient_id,doctor_id,appointment_id,visited_at,chief_complaint,diagnosis,diagnosis_code,notes,vitals,fee,follow_up_date,created_at)
    VALUES (@patient_id,@doctor_id,@appointment_id,@visited_at,@chief_complaint,@diagnosis,@diagnosis_code,@notes,@vitals,@fee,@follow_up_date,@created_at)`);
  const insertRx = db.prepare(`INSERT INTO prescription_items (visit_id,drug,dose,frequency,duration_days,instructions,position)
    VALUES (@visit_id,@drug,@dose,@frequency,@duration_days,@instructions,@position)`);
  const insertInvoice = db.prepare(`INSERT INTO invoices (number,patient_id,doctor_id,visit_id,issued_at,subtotal,discount,tax_rate,tax_amount,total,paid,status,notes,created_at)
    VALUES (@number,@patient_id,@doctor_id,@visit_id,@issued_at,@subtotal,@discount,@tax_rate,@tax_amount,@total,@paid,@status,@notes,@created_at)`);
  const insertItem = db.prepare(`INSERT INTO invoice_items (invoice_id,description,qty,unit_price,position) VALUES (?,?,?,?,?)`);
  const insertPayment = db.prepare(`INSERT INTO payments (invoice_id,amount,method,paid_at,note) VALUES (?,?,?,?,?)`);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const doctorIds = [];
  const run = db.transaction(() => {
    db.prepare('DELETE FROM appointments').run();
    db.prepare('DELETE FROM visits').run();
    db.prepare('DELETE FROM invoices').run();
    db.prepare('DELETE FROM patients').run();
    db.prepare('DELETE FROM doctors').run();

    for (const d of DOCTORS) {
      const info = insertDoctor.run({
        name_ar: d.name_ar, name_en: d.name_en, specialty_ar: d.specialty_ar, specialty_en: d.specialty_en,
        phone: `+20 1${between(0, 2)} ${between(100, 999)} ${between(1000, 9999)}`,
        color: d.color, work_days: d.work_days, work_start: d.work_start, work_end: d.work_end, slot_minutes: d.slot,
      });
      doctorIds.push({ id: Number(info.lastInsertRowid), ...d });
    }

    const patients = [];
    for (let i = 0; i < patientCount; i++) {
      const female = rand() < 0.58;
      const first = female ? pick(FEMALE) : pick(MALE);
      const family = pick(FAMILY);
      const name = `${first} ${family}`;
      const age = between(2, 78);
      const birth = new Date(today.getFullYear() - age, between(0, 11), between(1, 28));
      const created = addDays(today, -between(0, 400));
      created.setHours(between(9, 19), between(0, 59));
      const info = insertPatient.run({
        code: `P-${pad(i + 1, 5)}`,
        name_ar: name,
        name_en: `${female ? 'F' : 'M'} ${family}`,
        phone: `01${pick(['0', '1', '2', '5'])}${between(10000000, 99999999)}`,
        phone_alt: rand() < 0.2 ? `01${pick(['0', '1', '2'])}${between(10000000, 99999999)}` : '',
        gender: female ? 'female' : 'male',
        birth_date: dateStr(birth),
        national_id: '',
        address: `${between(1, 90)} شارع ${pick(['التحرير', 'النيل', 'الجمهورية', 'سعد زغلول', 'المشاية', 'الجيش'])}، ${pick(['المنصورة', 'طلخا', 'ميت غمر', 'دكرنس', 'شربين'])}`,
        allergies: rand() < 0.16 ? pick(ALLERGIES) : '',
        chronic: rand() < 0.22 ? pick(CHRONIC) : '',
        notes: rand() < 0.12 ? 'يفضل التواصل عبر الواتساب قبل الموعد.' : '',
        created_at: `${dateStr(created)} ${pad(created.getHours())}:${pad(created.getMinutes())}:00`,
      });
      patients.push({ id: Number(info.lastInsertRowid), name, female, age });
    }

    let invoiceSeq = 0;
    const invoiceNumbers = new Map();
    const makeInvoiceNumber = (isoDate) => {
      const year = isoDate.slice(0, 4);
      invoiceSeq += 1;
      const n = (invoiceNumbers.get(year) || 0) + 1;
      invoiceNumbers.set(year, n);
      return `INV-${year}-${pad(n, 4)}`;
    };

    for (let dayOffset = -historyDays; dayOffset <= futureDays; dayOffset++) {
      const date = addDays(today, dayOffset);
      const day = dateStr(date);
      for (const doctor of doctorIds) {
        const workDays = doctor.work_days.split(',').map(Number);
        if (!workDays.includes(date.getDay())) continue;
        const startMin = Number(doctor.work_start.slice(0, 2)) * 60 + Number(doctor.work_start.slice(3));
        const endMin = Number(doctor.work_end.slice(0, 2)) * 60 + Number(doctor.work_end.slice(3));
        const load = dayOffset === 0 ? between(6, 9) : dayOffset > 0 ? between(4, 8) : between(5, 11);
        let slot = startMin;
        for (let k = 0; k < load && slot + doctor.slot <= endMin; k++) {
          slot += doctor.slot * (rand() < 0.12 ? 2 : 1);
          if (rand() < 0.18) continue;
          const patient = pick(patients);
          const starts = `${day}T${pad(Math.floor(slot / 60))}:${pad(slot % 60)}`;
          let status;
          if (dayOffset < 0) status = rand() < 0.09 ? 'no_show' : rand() < 0.05 ? 'cancelled' : 'done';
          else if (dayOffset === 0) status = pick(['waiting', 'waiting', 'in_room', 'done', 'done', 'scheduled', 'scheduled']);
          else status = rand() < 0.06 ? 'cancelled' : 'scheduled';
          const checked = ['waiting', 'in_room', 'done'].includes(status) ? `${day} ${pad(Math.floor(slot / 60))}:${pad(slot % 60)}:00` : null;
          const info = insertAppt.run({
            patient_id: patient.id,
            doctor_id: doctor.id,
            starts_at: starts,
            duration_min: doctor.slot,
            status,
            reason: pick(COMPLAINTS[doctor.specialty_ar]),
            notes: '',
            checked_in_at: checked,
            started_at: status === 'in_room' || status === 'done' ? checked : null,
            finished_at: status === 'done' ? checked : null,
            created_at: `${dateStr(addDays(date, -between(1, 10)))} 12:00:00`,
          });
          const appointmentId = Number(info.lastInsertRowid);

          if (status === 'done' && rand() < 0.92) {
            const specialty = doctor.specialty_ar;
            const diagnosis = pick(DIAGNOSES[specialty]);
            const fee = between(2, 6) * 50 + (specialty === 'قلب وأوعية' ? 100 : 0);
            const visitedAt = `${day} ${pad(Math.floor(slot / 60))}:${pad((slot + doctor.slot) % 60)}:00`;
            const visitInfo = insertVisit.run({
              patient_id: patient.id,
              doctor_id: doctor.id,
              appointment_id: appointmentId,
              visited_at: visitedAt,
              chief_complaint: pick(COMPLAINTS[specialty]),
              diagnosis,
              diagnosis_code: '',
              notes: rand() < 0.35 ? 'يُراجع بعد أسبوعين مع نتائج التحاليل.' : '',
              vitals: JSON.stringify({
                bp: `${between(105, 145)}/${between(65, 95)}`,
                temp: (36 + rand() * 1.8).toFixed(1),
                pulse: between(62, 98),
                weight: between(12, 98),
              }),
              fee,
              follow_up_date: rand() < 0.4 ? dateStr(addDays(date, between(7, 30))) : null,
              created_at: visitedAt,
            });
            const visitId = Number(visitInfo.lastInsertRowid);
            const rxCount = between(1, 4);
            for (let r = 0; r < rxCount; r++) {
              const [drug, form] = pick(DRUGS);
              insertRx.run({
                visit_id: visitId,
                drug,
                dose: form === 'بخة' ? 'بختين' : form === 'كريم' || form === 'جل' ? 'طبقة رقيقة' : `١ ${form}`,
                frequency: pick(FREQUENCIES),
                duration_days: between(3, 14),
                instructions: rand() < 0.3 ? 'بعد الأكل' : '',
                position: r,
              });
            }
            if (rand() < 0.88) {
              const extra = rand() < 0.3 ? [{ description: pick(['تحليل دم شامل', 'أشعة تلفزيونية', 'رسم قلب', 'قياس سكر تراكمي']), qty: 1, unit_price: between(1, 3) * 50 }] : [];
              const items = [{ description: `كشف ${specialty}`, qty: 1, unit_price: fee }, ...extra];
              const subtotal = items.reduce((s, it) => s + it.qty * it.unit_price, 0);
              const discount = rand() < 0.12 ? 25 : 0;
              const total = money(subtotal - discount);
              const roll = rand();
              const paid = roll < 0.68 ? total : roll < 0.82 ? money(Math.round((total / 2) * 100) / 100) : 0;
              const status2 = paid <= 0 ? 'unpaid' : paid >= total - 0.01 ? 'paid' : 'partial';
              const number = makeInvoiceNumber(day);
              const invInfo = insertInvoice.run({
                number, patient_id: patient.id, doctor_id: doctor.id, visit_id: visitId,
                issued_at: visitedAt, subtotal, discount, tax_rate: 0, tax_amount: 0, total, paid, status: status2,
                notes: '', created_at: visitedAt,
              });
              const invoiceId = Number(invInfo.lastInsertRowid);
              items.forEach((it, index) => insertItem.run(invoiceId, it.description, it.qty, it.unit_price, index));
              if (paid > 0) {
                insertPayment.run(invoiceId, paid, pick(METHODS), visitedAt, '');
              }
            }
          }
        }
      }
    }
  });
  run();

  const counts = {};
  for (const t of ['doctors', 'patients', 'appointments', 'visits', 'prescription_items', 'invoices', 'invoice_items', 'payments']) {
    counts[t] = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  }
  return counts;
}

function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM patients').get().n === 0;
}

module.exports = { seedDemo, isEmpty };
