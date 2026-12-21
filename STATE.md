# حالة الشغل (20 ديسمبر 2026، 4:58 م)

## خلص ومجرّب ومسلَّم
| المشروع | الاختبارات | التسليم |
|---|---|---|
| `~/work/system-electron` (القالب) | 45/45 + حزمة AppImage اشتغلت | /downloads/system-electron.zip + .bundle |
| `~/work/nabd-clinic` (نبض) | 27/27 | /downloads/nabd-clinic.zip + .bundle |
| `~/work/saidali-pharmacy` (صيدلي) | 7/7 | /downloads/saidali-pharmacy.zip + .bundle |
| `~/work/hudur-reception` (حضور) | 5/5 | /downloads/hudur-reception.zip + .bundle |
| `~/work/sayr-factory` (سير) | 5/5 | /downloads/sayr-factory.zip + .bundle |
| `~/work/sufra-desktop` (سفرة) | 5/5 | /downloads/sufra-desktop.zip + .bundle |
| `~/work/system-rust` (الكور فقط) | 7/7 cargo test | /downloads/system-rust.zip + .bundle |

## الجاي بالترتيب
1. **system-rust واجهة**: `src-tauri` (Tauri v2) + Vite frontend بنفس تصميم القالب. webkit2gtk مش موجود → الكور بـcargo test، الواجهة `vite build` + صور من google-chrome headless، والبناء على Actions.
2. **system-flutter**: نزّل SDK: `curl -L -o ~/work/flutter.tar.xz https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.38.1-stable.tar.xz` (foreground، العمليات الخلفية بتتقفل). Dart license: `~/work/miftah/miftah/packages/dart/miftah_service.dart`.

## قواعد اتبعتت وليها تكرار
- نسخ مشروع: `rsync -a --exclude node_modules --exclude .git ...` ثم `cp -al node_modules`. **ممنوع `cp -al` على الشجرة كلها** (hardlinks = تعديل مشترك).
- سكرينشوتس: `xvfb-run -a ./node_modules/.bin/electron --no-sandbox scripts/screenshot.js` مع انتظار 2200ms بعد كل تنقّل.
- مفتاح ترخيص تجربة لكل منتج: `MIFTAH_TEST_FIXTURES=~/work/miftah/miftah/packages/node/test node scripts/make-demo-license.js`.
- `cargo` على المسار: `export PATH="$HOME/.cargo/bin:$PATH"`.
- مفتاح الترخيص العام الحالي = مفتاح تجربة miftah (قرار محمد: مؤقت، موثّق في README).
