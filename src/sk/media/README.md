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

## الإضافات الجديدة (`actions/`, `defaults/`, `speech/`, `ocr/`, `image-tools/`)

```text
src/sk/media/
  actions/
    index.ts               # التصدير العام للإجراءات
    types.ts               # أنواع الإجراءات (copy, share, call, sms, email, whatsapp, print, label)
    registry.ts            # سجل الإجراءات (skRegisterMediaAction / skGetMediaActionComponent)
    phoneUtils.ts          # تنظيف الأرقام العربية/الهندية -> لاتينية وإضافة رمز الدولة (+964)
    SkCopyAction.tsx       # نسخ مع بديل execCommand وإدخال يدوي عند فشل الحافظة
    SkShareAction.tsx      # Web Share API مع فحص canShare وحجم iOS (<=10MB) وتجاهل AbortError
    SkContactActions.tsx   # روابط tel: و sms: و mailto: و wa.me بعد التحقق
    SkPrintAction.tsx      # طباعة أصلية window.print() مع SkPrintHeader و SkPrintFooter
    print.css              # أنماط @media print لـ RTL وفواصل الصفحات وإخفاء الأزرار
    SkLabelPrint.tsx       # طباعة ملصقات باركود/QR (dynamic import لـ jsbarcode و qrcode)
  defaults/
    index.ts
    skAutoValues.ts        # دوال now / today / currentUser / currentLocation / counter / sequence
    skUseAutoValues.ts     # خطاف memoized لا يستبدل قيماً أدخلها المستخدم يدوياً
  speech/
    index.ts
    skUseSpeechRecognition.ts  # غلاف SpeechRecognition / webkitSpeechRecognition
    SkSpeechButton.tsx         # زر إملاء صوتي يستخدم نمط targets/ مع بديل تعطيل واضح
  ocr/
    index.ts
    vinValidator.ts        # تحقق VIN (17 خانة، بلا I/O/Q، مع فحص خانة التحقق mod-11)
    tesseractAdapter.ts    # محوّل Tesseract.js اختياري محمّل ديناميكياً (غير مثبّت افتراضياً)
    SkOcrReviewField.tsx   # مسار التقاط صورة -> ai-assist -> جدول مراجعة إلزامي قبل الاعتماد
  image-tools/
    index.ts
    types.ts               # واجهات SkImageCropperProps و SkImageAnnotatorProps
    SkImageCropper.tsx     # واجهة مبدئية مسجّلة (التنفيذ الكامل مؤجّل)
    SkImageAnnotator.tsx   # واجهة مبدئية مسجّلة (التنفيذ الكامل مؤجّل)
```

### إضافة إجراء جديد في 3 خطوات
1. أنشئ مكوّن الإجراء داخل `src/sk/media/actions/SkMyAction.tsx` يقبل `SkMediaActionBaseProps` مع أهداف لمس `>= 44px` ومتغيرات `--sk-text-*`.
2. سجّله عبر `skRegisterMediaAction("myAction", SkMyAction)` داخل `src/sk/media/actions/registry.ts`.
3. صدّره من `src/sk/media/actions/index.ts` وأضف اسمه إلى `SkMediaActionType` في `src/sk/media/actions/types.ts`.

### مصفوفة دعم المتصفحات للإضافات الجديدة

| الميزة | Android Chrome | iOS Safari (16+) | Desktop Chrome/Edge | Desktop Firefox | Android WebView |
| --- | :---: | :---: | :---: | :---: | :---: |
| `navigator.clipboard` (نسخ) | مدعوم (HTTPS) | مدعوم (HTTPS) | مدعوم (HTTPS) | مدعوم (HTTPS) | بديل يدوي |
| `navigator.share` (مشاركة) | مدعوم | مدعوم (ملفات `<=10MB`) | محدود | غير مدعوم | غير مدعوم |
| روابط `tel:/sms:/mailto:/wa.me` | مدعوم | مدعوم | حسب النظام | حسب النظام | مدعوم |
| `window.print()` وملصقات QR/Barcode | مدعوم | مدعوم | مدعوم | مدعوم | محدود |
| `SpeechRecognition` (صوت إلى نص) | مدعوم | مدعوم (`webkit`) | مدعوم | غير مدعوم | غير مضمون |

### ملاحظات مهمة ومشاكل معروفة
- **الإدخال الصوتي (`speech`)**: قائمة اللغات (`ar-IQ`, `ar-SA`, `en-US`) **غير رسمية** ولا نضمن دعم لهجة عراقية محددة؛ يجب الاختبار على الأجهزة الفعلية. عند عدم الدعم يُعطّل الزر مع تلميح ويبقى الإدخال اليدوي متاحاً.
- **قراءة النص (`ocr`)**: دقة التعرّف المحلي عبر `tesseract.js` على اللغة العربية ولوحات المركبات محدودة (نحو 60–70% في تجارب موثّقة)؛ لذلك **المراجعة البشرية إلزامية**، ويُفضَّل الباركود/QR لقراءة `VIN`.
- **القيم التلقائية (`autoValue`)**: الخادم هو المرجع النهائي للوقت والمستخدم والأرقام التسلسلية. لا تُستبدل قيمة أدخلها المستخدم يدوياً أو حقل لمسه (`touchedFields`).
- **أدوات الصور (`crop`, `annotate`)**: تم توفير الواجهات والأنواع والتسجيل في `registry.ts` فقط؛ التنفيذ التفاعلي الكامل مؤجّل.
- **مشاركة الملفات على iOS**: قد يرفض Safari الملفات الأكبر من ~10MB أو أنواع MIME غير مدعومة بصمت؛ يتم التحويل تلقائياً إلى بديل "تنزيل".
- **الطباعة إلى PDF**: لم تُثبّت مكتبة `jsPDF` (v4.2.1، MIT، حجم غير مضغوط ~30MB)؛ تم الاكتفاء بـ `window.print()` و`print.css` بانتظار قرارك قبل تثبيتها إن لزم.

