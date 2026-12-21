# إثبات التشغيل — system-electron

كل رقم هنا مقاس على نفس الجهاز اللي اتبنى عليه القالب (Electron 38.8.6، Node 22.22، SQLite 3.37).

## 1. الاختبارات

```
npm test   →  45 tests, 45 pass, 0 fail   (8.7s)
```

| المجموعة | العدد | أهم حالة |
|---|---|---|
| license | 9 | ١٥ حالة من `tests/miftah-vectors.json` المشتركة مع Rust وDart |
| db + migrations | 6 | قاعدة قديمة بتاخد عمود جديد وصفوفها تفضل |
| export | 4 | شيت Excel حقيقي RTL + CSV بـBOM + HTML للـPDF بيهرب النص |
| import | 5 | مطابقة أعمدة عربية تلقائية + أخطاء/مكرر + أرقام عربية |
| backup | 4 | نسخة → مسح البيانات → استعادة + نسخة أمان |
| usb | 5 | تشفير/فك، كلمة سر غلط، جهاز تاني، ملف مش نسخة |
| updater | 6 | توقيع غلط، هاش متغيّر، نسخة أقدم، `..` في المسار |
| sync | 5 | ULID، soft delete، rev، outbox |
| perf | 1 | ٥٠ ألف صف |

## 2. الأداء (٥٠٠٠٠ صف عملاء)

```
PERF {"insertMs":541,"page1Ms":6,"deepPageMs":40.1,"searchMs":17.9,
      "searchPhoneMs":15.3,"csvMs":412,"xlsxMs":4015,"xlsxBytes":1831717}
```

## 3. تشغيل البرنامج نفسه (Electron تحت Xvfb)

```
license status: OK CKYP-XEAG-C8Z5-XG3D 365
shot 01-dashboard: 1440x873
shot 02-customers: 1440x873   (140 سجل، ULID، صفحة 1 من 6)
shot 03-invoices: 1440x873
shot 04-customer-form: 1440x873
shot 05-settings / 06-settings-dark / 07-customers-dark
shot 08-license / 09-customers-english
shot 10-activation (مفتاح مش موجود → شاشة تفعيل)
pdf: 175KB rows=140
xlsx: 12KB rows=140
csv: 140 rows
backup: demo-20261220-164628.sqlite 144KB
usb: backup-usb-20261220-164628.mfbak 144KB
usb restore: true {"customers":140,"invoices":70}
```

## 4. الحزمة

```
release/Nabd Clinic-1.0.0-x86_64.AppImage   118MB
تشغيلها: أنشأت قاعدة البيانات، طبّقت migrations 1..4، كتبت .miftah-state
```

## 5. الملفات الناتجة

- `docs/screenshots/*.png` — من البرنامج شغال
- `docs/samples/customers.pdf` — PDF عربي RTL حقيقي
- `docs/samples/customers.xlsx` — شيت Excel
- `docs/samples/customers.csv`
- `docs/samples/backups/*.sqlite` + `docs/samples/usb-volume/*.mfbak`
