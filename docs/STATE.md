# حالة المشروع (`STATE.md`)

آخر تحديث: 2026-12-19

## ما تم إنجازه
- ✅ طبقة `src/sk/table/` المتوافقة مع `api-contract.yaml v0.8.0` (15 ميزة مستقلة، إفصاح تدريجي في شريط الأدوات، نوافذ بملء الشاشة على الشاشات الصغيرة، `labels.create`).
- ✅ طبقة `src/sk/ui/` للتحكم بحجم الخط (`--sk-font-scale` و`SkFontScaleControl`).
- ✅ طبقة `src/sk/media/` الكاملة: حقول (`file`, `image`, `barcode`, `audio`, `video`, `signature`, `location`)، وجهات مسح `targets/`، إجراءات `actions/` (`copy`, `share`, `call`, `sms`, `email`, `whatsapp`, `print`, `label`)، قيم تلقائية `defaults/`، إملاء صوتي `speech/`، OCR/VIN `ocr/`، وهياكل `image-tools/`.
- ✅ قاعدة البيانات المترابطة التجريبية (`server/demoDb/`): 4 جداول مرتبطة (`branches`, `customers`, `vehicles`, `workOrders`) + جدول موحّد حي (`records`) يدمج الكل مع وسائط محلية حقيقية في `public/demo-media/`.
- ✅ واجهة موحّدة نظيفة في `src/workspace/` وحذف جميع الأمثلة القديمة المتفرقة من `src/components/`.
- ✅ تبديل الأدوار المباشر (`RoleSwitcher`) للتحقق من صلاحيات `admin` / `editor` / `readonly` وحجب الحقول الحساسة.
- ✅ ربط قاعدة بيانات **Cloud SQL (PostgreSQL)** عبر **Drizzle ORM** (`src/db/schema.ts`, `src/db/index.ts`, `src/db/repository.ts`, `src/db/users.ts`) مع مصادقة **Firebase Auth** (تسجيل دخول Google عبر `signInWithPopup` والتحقق من التوكن على الخادم عبر `firebase-admin`).

## الخطوات القادمة
- ربط `public/demo-media` أو نقاط رفع الملفات الفعلية (`POST /api/uploads` و`POST /api/uploads/presign`) عند الانتقال من البيئة التجريبية إلى خادم إنتاجي.
- اختبار يدوي على أجهزة حقيقية: Chrome على Android وSafari على iOS وسطح المكتب (الوضع الفاتح والداكن وRTL على 320/768/1280px)، خصوصاً `SpeechRecognition` و`navigator.share` و`window.print()`.
- استكمال التنفيذ التفاعلي الكامل لـ `SkImageCropper` و`SkImageAnnotator` عند الحاجة.

## أسئلة مفتوحة
- هل ترغب بتثبيت `jspdf` (`4.2.1`, ~30MB) لتصدير PDF برمجياً، أم الاكتفاء بـ `window.print()` و`print.css`؟
- هل ترغب بتثبيت `react-easy-crop` لتفعيل `SkImageCropper` بالكامل؟
