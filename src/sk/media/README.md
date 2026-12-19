# `src/sk/media` — الوسائط وحقول الإدخال الخاصة

مجلد مستقل داخل الإطار يوفّر حقول رفع الملفات، الصور والكاميرا، مسح الباركود/QR، تسجيل الصوت، تسجيل الفيديو، والتوقيع، متوافقة مع نماذج وجداول `SkDataTable` ومع عقد `api-contract.yaml v0.8.0`.

## هيكل المجلد

```text
src/sk/media/
  index.ts                 # التصدير العام
  types.ts                 # الأنواع المشتركة (SkMediaValue, SkMediaFieldType, SkMediaError...)
  registry.ts              # سجل أنواع الحقول (type -> React component)
  capabilities.ts          # كشف قدرات المتصفح/المنصة (كاميرا، ميكروفون، BarcodeDetector، HTTPS، Capacitor)
  adapters/
    types.ts               # واجهات المحوّلات (ScanBarcode, TakePhoto, RecordAudio, RecordVideo)
    web.ts                 # تنفيذ الويب (Web APIs + html5-qrcode)
    capacitor.ts           # تنفيذ Capacitor (تحميل ديناميكي فقط على المنصات الأصلية)
    index.ts               # اختيار المحوّل وقت التشغيل
  fields/
    SkFileField.tsx        # رفع ملفات مع السحب والإفلات (react-dropzone)
    SkImageField.tsx       # زرّان منفصلان: التقاط / معرض + ضغط صور (browser-image-compression)
    SkBarcodeField.tsx     # إدخال نصي + ماسح باركود/QR مباشر ومن صورة
    SkAudioField.tsx       # تسجيل صوتي مع مؤقت وإيقاف مؤقت ومعاينة قبل الحفظ
    SkVideoField.tsx       # تسجيل فيديو 720p ~2.5Mbps مع معاينة قبل الحفظ
    SkSignatureField.tsx   # لوحة توقيع (react-signature-canvas) محمّلة كسولاً
  hooks/
    skUseMediaPermissions.ts
    skUseMediaRecorder.ts
    skUseBarcodeScanner.ts
    skUseUpload.ts
  targets/
    index.ts
    types.ts               # SkScanTargetType, SkScanConfig, SkScanTargetConfig
    resolveTarget.ts       # تنظيف القيمة وتوجيهها إلى field/search/columnFilter/lookup/addRow/callback
    skUseScanTarget.ts     # skUseScanTarget + skUseTableScanBinding
    SkScanButton.tsx       # زر مسح قابل للإرفاق بأي حقل أو مربع بحث أو فلتر عمود
  utils/
    compressImage.ts
    pickMimeType.ts
    validateFile.ts
  ui/
    SkMediaPreview.tsx     # SkUploadProgressBar, SkMediaPreview, SkMediaCell
    SkMediaError.tsx
    SkCameraSheet.tsx      # نافذة كاميرا بملء الشاشة بأهداف لمس >= 44px
  __tests__/
    media.test.tsx
  README.md
```

## إضافة نوع حقل وسائط جديد في 3 خطوات

1. **أنشئ مكوّن الحقل** داخل `src/sk/media/fields/SkMyField.tsx` يقبل `SkMediaFieldProps` ويُحافظ على memoization لكل من `state` و`actions` ويستخدم متغيرات `--sk-text-*` ومفاتيح الترجمة `sk.media.*`.
2. **سجّله في السجل** باستدعاء `skRegisterMediaField("myType", SkMyField)` (في `registry.ts` أو عند تهيئة التطبيق).
3. **اربطه مع السيرفر والأنواع** بإضافة النوع إلى `SkMediaFieldType` في `types.ts` (و`SkFieldType` / `SkCellType` في `src/sk/table/core/types.ts`)، وإضافة حالة عرضه في `SkMediaCell` داخل `ui/SkMediaPreview.tsx`.

## مصفوفة دعم المتصفحات والمنصات

| الميزة | Android Chrome | iOS Safari (16+) | iOS PWA | Desktop Chrome/Edge | Desktop Firefox |
| --- | :---: | :---: | :---: | :---: | :---: |
| رفع ملف / سحب وإفلات | مدعوم | مدعوم | مدعوم | مدعوم | مدعوم |
| التقاط صورة (`capture`) | مدعوم | مدعوم | مدعوم | اختيار ملف | اختيار ملف |
| ضغط الصور + EXIF + HEIC | مدعوم | مدعوم | مدعوم | مدعوم | مدعوم |
| مسح الباركود المباشر (`BarcodeDetector` / `html5-qrcode`) | أصلي | بديل JS | بديل JS | أصلي | بديل JS |
| تسجيل الصوت (`MediaRecorder`) | WebM/Opus | MP4/AAC | MP4/AAC | WebM/Opus | WebM/Opus |
| تسجيل الفيديو (`MediaRecorder`) | WebM/VP8-9 | MP4/H.264 | MP4/H.264 | WebM/VP8-9 | WebM/VP8-9 |
| لوحة التوقيع (`Canvas`) | مدعوم | مدعوم | مدعوم | مدعوم | مدعوم |

## مشكلات معروفة (iOS و PWA)

- **صيغة MediaRecorder**: لا يفترض iOS Safari (أقل من 18.4) دعم `audio/webm` أو `video/webm`. يتم اختيار الصيغة تلقائياً عبر `MediaRecorder.isTypeSupported` مع إعطاء أولوية لـ WebM ثم MP4/AAC/H.264.
- **إعادة استخدام `MediaStream` في iOS PWA**: قد يتوقّف المسار عند التبديل بين التطبيقات أو بعد إيقاف التسجيل؛ لذلك تُوقَف جميع مسارات `MediaStreamTrack` فور الإغلاق أو الإلغاء أو فكّ التثبيت، ويُنشَأ مسار جديد في كل جلسة.
- **السياق الآمن (HTTPS)**: تتطلب `getUserMedia` اتصال HTTPS (أو `localhost`). عند التشغيل في سياق غير آمن تظهر رسالة `INSECURE_CONTEXT` مع إبقاء خيار اختيار الملف متاحاً كبديل دون قفل النموذج.
- **صور iOS بصيغة HEIC/HEIF**: يقوم `compressImage.ts` بتحويل الصور إلى `image/jpeg` وإصلاح اتجاه EXIF وإزالة البيانات الوصفية داخل Web Worker.
- **Capacitor**: حزم `@capacitor/camera` و`@capacitor/barcode-scanner` غير مثبّتة في بناء الويب؛ ويحمّلها `adapters/capacitor.ts` ديناميكياً باستخدام `/* @vite-ignore */` فقط عند التحقق من `Capacitor.isNativePlatform() === true`.

## تهيئة وجهة المسح (`scan`) وموقع التخزين (`storage`)

### مثال `scan` (JSON)

```json
{
  "type": "lookup",
  "targetKey": "sku",
  "matchKey": "sku",
  "mode": "replace",
  "continuous": true,
  "formats": ["qr_code", "ean_13", "code_128"],
  "onMatch": "openRow",
  "onNoMatch": "createRow"
}
```

- يُنظّف النص الممسوح تلقائياً (`trim` وإزالة محارف التحكم) ولا يُنفَّذ ولا يُعرض كـ HTML.
- في `SkSearchInput` مرّر `enableScan` أو `scanConfig`؛ وفي فلاتر الأعمدة مرّر `scan: true` أو كائن `SkScanConfig` داخل `columnFilters[field]`، أو استخدم الخطاف `skUseTableScanBinding`.

### مثال `storage` (JSON)

```json
{
  "provider": "signedUrl",
  "uploadUrl": "/api/uploads/presign",
  "pathTemplate": "attachments/{year}/{month}/{uuid}.{ext}",
  "access": "private",
  "maxSizeMB": 10
}
```

- المزوّدات المدعومة: `"server"` (رفع multipart إلى الخادم)، `"signedUrl"` (طلب رابط موقّع ثم رفع مباشر)، `"inline"` (معاينة محلية بالمتصفح).
- الخادم هو من يحسب المسار النهائي ويتحقق من النوع والحجم والصلاحيات، ويُحفظ في الصف مرجع البيانات الوصفية فقط (`{ url, name, mime, size }`).
