# عقد رسائل السيرفر للوسائط (`SERVER_MESSAGE_CONTRACT.md`)

يوضّح هذا المستند تمثيل حقول الوسائط والإدخال الخاصة ضمن تعريف الأعمدة (`table_columns`) والحقول (`resourceDefinition.fields`) المتوافقة مع `api-contract.yaml v0.8.0`.

## 1. أنواع الحقول المدعومة في `table_columns`

| القيمة في `type` / `cellType` | الوصف | القيمة المخزّنة في السجل | التعديل الجماعي | استيراد Excel |
| --- | --- | --- | :---: | :---: |
| `"file"` | مرفق عام | `SkMediaValue` (أو مصفوفة عند `multiple: true`) | مستبعد | مستبعد* |
| `"image"` | صورة / كاميرا | `SkMediaValue` (أو مصفوفة عند `multiple: true`) | مستبعد | مستبعد* |
| `"audio"` | تسجيل أو ملف صوتي | `SkMediaValue` | مستبعد | مستبعد* |
| `"video"` | تسجيل أو ملف فيديو | `SkMediaValue` | مستبعد | مستبعد* |
| `"signature"` | توقيع بخط اليد (PNG) | `SkMediaValue` | مستبعد | مستبعد* |
| `"barcode"` | باركود / رمز QR | `string` (نص خام) | مسموح | مسموح |
| `"location"` | موقع جغرافي (GPS) | `SkLocationValue` (`{ lat, lng, accuracy, timestamp }`) | مستبعد | مستبعد |

\* يمكن السماح باستيراد رابط نصي لحقل وسائط في معالج Excel فقط عند تعيين `allowTextUrlImport: true` في تعريف الحقل. يبقى الحقل مستبعداً من التعديل الجماعي في جميع الأحوال.

## 2. شكل القيمة المخزّنة (`SkMediaValue`)

يُرفَع الملف أولاً إلى نقطة الرفع، ثم يُخزَّن داخل السجل كائن البيانات الوصفية فقط (لا يُخزَّن محتوى Base64 أو الملف الثنائي داخل السجل):

```json
{
  "url": "https://cdn.example.com/uploads/2026/01/receipt.jpg",
  "name": "receipt.jpg",
  "mime": "image/jpeg",
  "size": 245760,
  "width": 1280,
  "height": 960
}
```

للمقاطع الصوتية والفيديو يُضاف الحقل الاختياري `duration` (بالثواني):

```json
{
  "url": "https://cdn.example.com/uploads/2026/01/voice-note.mp4",
  "name": "voice-note.mp4",
  "mime": "audio/mp4",
  "size": 102400,
  "duration": 42
}
```

## 3. خيارات الحقل (`options` / `cellOptions`)

| الخيار | النوع | الافتراضي | الوصف |
| --- | --- | --- | --- |
| `accept` | `string \| string[]` | حسب النوع | أنواع MIME أو الامتدادات المسموحة (مثال: `"image/*,.pdf"`). |
| `maxSizeMB` | `number` | `25` (للملفات) | الحد الأقصى لحجم الملف بالميجابايت قبل/بعد الضغط. |
| `maxDurationSec` | `number` | `600` (صوت) / `300` (فيديو) | الحد الأقصى لمدة التسجيل بالثواني. |
| `multiple` | `boolean` | `false` | السماح باختيار ورفع عدة ملفات (لـ `file` و`image`). |
| `facing` | `"user" \| "environment"` | `"environment"` | توجيه الكاميرا الافتراضي (أمامية أو خلفية). |
| `uploadUrl` | `string` | `"/api/uploads"` | عنوان نقطة رفع الملفات (اختياري). |
| `allowTextUrlImport` | `boolean` | `false` | السماح بربط عمود نصي كرابط أثناء استيراد Excel فقط. |
| `scan` | `object` (`SkScanConfig`) | `undefined` | تهيئة وجهة المسح وسلوكه (انظر القسم 5). |
| `storage` | `object` (`SkMediaStorageConfig`) | `undefined` | تهيئة مزوّد التخزين والمسار وصلاحية الوصول والحد الأقصى (انظر القسم 6). |
| `geo` | `object` (`SkGeoOptions`) | `{ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000, watch: false }` | خيارات تحديد الموقع الجغرافي لحقول `location` (انظر القسم 7). |

## 4. مثال لرسالة `table_columns` من السيرفر

```json
{
  "ok": true,
  "data": {
    "resource": "inspections",
    "table_columns": [
      {
        "key": "asset_code",
        "header": "رمز الأصل",
        "cellType": "barcode"
      },
      {
        "key": "photo",
        "header": "صورة الموقع",
        "cellType": "image",
        "cellOptions": {
          "accept": "image/jpeg,image/png,image/webp",
          "maxSizeMB": 5,
          "facing": "environment",
          "multiple": false,
          "uploadUrl": "/api/uploads"
        }
      },
      {
        "key": "voice_note",
        "header": "ملاحظة صوتية",
        "cellType": "audio",
        "cellOptions": {
          "maxSizeMB": 10,
          "maxDurationSec": 180
        }
      },
      {
        "key": "clip",
        "header": "مقطع فيديو",
        "cellType": "video",
        "cellOptions": {
          "maxSizeMB": 50,
          "maxDurationSec": 300,
          "facing": "environment"
        }
      },
      {
        "key": "signature",
        "header": "توقيع المشرف",
        "cellType": "signature"
      },
      {
        "key": "report_file",
        "header": "ملف التقرير",
        "cellType": "file",
        "cellOptions": {
          "accept": ".pdf,.docx",
          "maxSizeMB": 15,
          "storage": {
            "provider": "signedUrl",
            "uploadUrl": "/api/uploads/presign",
            "pathTemplate": "inspections/{year}/{month}/{uuid}.{ext}",
            "access": "private",
            "maxSizeMB": 15
          }
        }
      }
    ]
  },
  "meta": {
    "version": "0.8.0"
  }
}
```

## 5. تهيئة وجهة المسح (`scan`)

يمكن إرفاق خاصية `scan` بأي حقل باركود أو فلتر عمود أو مربع بحث دون تثبيت الوجهة داخل المكوّن:

| المفتاح | القيم المسموحة | الوصف |
| --- | --- | --- |
| `type` | `"field" \| "search" \| "columnFilter" \| "lookup" \| "addRow" \| "callback"` | وجهة نتيجة المسح. |
| `targetKey` | `string` | اسم الحقل أو العمود الهدف. |
| `mode` | `"replace" \| "append"` | استبدال القيمة الحالية أو إلحاق القيمة الجديدة بها. |
| `continuous` | `boolean` | إبقاء الماسح مفتوحاً للمسح المتتابع مع تجنب تكرار نفس الرمز لحظياً. |
| `formats` | `string[]` | الصيغ المطلوبة (مثل `["qr_code", "ean_13", "code_128"]`). |
| `onMatch` | `"openRow" \| "select" \| "focus" \| "none"` | الإجراء عند العثور على سجل مطابق في وضع `lookup`. |
| `onNoMatch` | `"none" \| "alert" \| "createRow"` | البديل عند عدم وجود تطابق في وضع `lookup`. |
| `matchKey` | `string` | العمود المستعمل للمطابقة في `lookup`. |

مثال JSON لتهيئة `scan`:

```json
{
  "key": "sku",
  "header": "رمز الصنف",
  "cellType": "barcode",
  "cellOptions": {
    "scan": {
      "type": "lookup",
      "targetKey": "sku",
      "matchKey": "sku",
      "mode": "replace",
      "continuous": true,
      "formats": ["ean_13", "code_128", "qr_code"],
      "onMatch": "openRow",
      "onNoMatch": "createRow"
    }
  }
}
```

## 7. حقل تحديد الموقع الجغرافي (`location` / `geo`)

يُخزَّن الموقع الجغرافي في الصف ككائن رقمي فقط:

```json
{
  "lat": 24.7136,
  "lng": 46.6753,
  "accuracy": 18,
  "timestamp": 1766170000000
}
```

خيارات `geo` المدعومة:
- `enableHighAccuracy` (افتراضي `false`)
- `timeout` بالمللي ثانية (افتراضي `10000`)
- `maximumAge` بالمللي ثانية (افتراضي `60000`)
- `watch` (افتراضي `false` — لا تتبّع في الخلفية)

عند رفض الإذن أو العمل على `HTTP` غير آمن أو حظر `Permissions-Policy` أو انتهاء المهلة، يعرض المكوّن رسالة واضحة ويفتح بديل الإدخال اليدوي للإحداثيات.

## 8. وظائف الذكاء الاصطناعي الإضافية (`ai_tasks` و`table_settings.features`)

يمكن للخادم تعريف وظائف إضافية لمسار النسخ/اللصق (`src/sk/ai-assist/`) داخل تعريف المورد المسطّح، وتفعيل الميزة عبر `table_settings.features`:

```json
{
  "table_settings": {
    "features": ["aiAssist"]
  },
  "ai_tasks": [
    {
      "id": "classifyPriority",
      "label": "تصنيف الأولوية",
      "template": "صنّف كل سجل إلى low أو normal أو high اعتماداً على العنوان والمحتوى.",
      "mode": "update",
      "responseSchema": {
        "priority": { "type": "enum", "values": ["low", "normal", "high"], "required": true }
      }
    }
  ]
}
```

- `mode`: `"update" | "create" | "both"`.
- تمر الميزة عبر `skResolveFeatures` وتتطلب صلاحية `edit`/`update` على الأقل مع وجود حقول قابلة للكتابة غير حساسة.
- لا يُرسل أي شيء للخادم إلا بعد المراجعة والضغط على «تأكيد التنفيذ» عبر `POST /batch`.

## 6. تهيئة موقع التخزين (`storage`)

يُحفظ في الصف دائماً مرجع البيانات الوصفية فقط (`{ url, name, mime, size, width?, height?, duration? }`). **الخادم هو المسؤول الوحيد عن حساب المسار النهائي والتحقق من نوع الملف وحجمه وصلاحيات المستخدم.**

| المفتاح | القيم المسموحة | الوصف |
| --- | --- | --- |
| `provider` | `"server" \| "signedUrl" \| "inline"` | آلية الرفع (`server`: multipart للخادم، `signedUrl`: رابط موقّع مباشر للتخزين، `inline`: معاينة محلية بالمتصفح دون رفع). |
| `uploadUrl` | `string` | عنوان نقطة الرفع أو نقطة إصدار الرابط الموقّع (`/api/uploads` أو `/api/uploads/presign`). |
| `pathTemplate` | `string` | تلميح قالب مسار للخادم (مثل `"orders/{year}/{month}/{uuid}.{ext}"`). |
| `access` | `"public" \| "private"` | سياسة الوصول المطلوبة (يعتمدها الخادم). |
| `maxSizeMB` | `number` | الحد الأقصى للحجم بالميجابايت للتحقق المسبق (مع إعادة التحقق في الخادم). |

مثال JSON لتهيئة `storage`:

```json
{
  "key": "receipt_image",
  "header": "صورة الإيصال",
  "cellType": "image",
  "cellOptions": {
    "accept": "image/jpeg,image/png,image/webp",
    "storage": {
      "provider": "server",
      "uploadUrl": "/api/uploads",
      "pathTemplate": "receipts/{tenant}/{year}/{uuid}.{ext}",
      "access": "private",
      "maxSizeMB": 5
    }
  }
}
```

## 7. حقل تحديد الموقع الجغرافي (`location` / `geo`)

يُخزَّن الموقع الجغرافي في الصف ككائن رقمي فقط:

```json
{
  "lat": 24.7136,
  "lng": 46.6753,
  "accuracy": 18,
  "timestamp": 1766170000000
}
```

خيارات `geo` المدعومة:
- `enableHighAccuracy` (افتراضي `false`)
- `timeout` بالمللي ثانية (افتراضي `10000`)
- `maximumAge` بالمللي ثانية (افتراضي `60000`)
- `watch` (افتراضي `false` — لا تتبّع في الخلفية)

عند رفض الإذن أو العمل على `HTTP` غير آمن أو حظر `Permissions-Policy` أو انتهاء المهلة، يعرض المكوّن رسالة واضحة ويفتح بديل الإدخال اليدوي للإحداثيات.

## 8. وظائف الذكاء الاصطناعي الإضافية (`ai_tasks` و`table_settings.features`)

يمكن للخادم تعريف وظائف إضافية لمسار النسخ/اللصق (`src/sk/ai-assist/`) داخل تعريف المورد المسطّح، وتفعيل الميزة عبر `table_settings.features`:

```json
{
  "table_settings": {
    "features": ["aiAssist"]
  },
  "ai_tasks": [
    {
      "id": "classifyPriority",
      "label": "تصنيف الأولوية",
      "template": "صنّف كل سجل إلى low أو normal أو high اعتماداً على العنوان والمحتوى.",
      "mode": "update",
      "responseSchema": {
        "priority": { "type": "enum", "values": ["low", "normal", "high"], "required": true }
      }
    }
  ]
}
```

- `mode`: `"update" | "create" | "both"`.
- تمر الميزة عبر `skResolveFeatures` وتتطلب صلاحية `edit`/`update` على الأقل مع وجود حقول قابلة للكتابة غير حساسة.
- لا يُرسل أي شيء للخادم إلا بعد المراجعة والضغط على «تأكيد التنفيذ» عبر `POST /batch`.

## 9. مفاتيح الإجراءات والقيم التلقائية والصوت وOCR (`actions`, `autoValue`, `speech`, `ocr`)

يمكن للخادم تفعيل وتهيئة هذه القدرات ضمن `table_settings.features` و`table_columns` مع مرورها عبر الصلاحيات (`skResolveFeatures`):

```json
{
  "table_settings": {
    "features": ["actions", "autoValue", "speech", "ocr"],
    "defaultCountryCode": "+964"
  },
  "table_columns": [
    {
      "key": "created_at",
      "header": "تاريخ الإنشاء",
      "type": "datetime",
      "readOnly": true,
      "autoValue": "now"
    },
    {
      "key": "order_no",
      "header": "رقم أمر الشغل",
      "type": "string",
      "autoValue": { "kind": "counter", "prefix": "WO-", "endpoint": "/api/sequences/work_orders" }
    },
    {
      "key": "created_by",
      "header": "المنشئ",
      "type": "string",
      "readOnly": true,
      "autoValue": { "kind": "currentUser", "userProperty": "name" }
    },
    {
      "key": "customer_phone",
      "header": "هاتف العميل",
      "type": "string",
      "actions": ["copy", "call", "sms", "whatsapp"],
      "cellOptions": { "defaultCountryCode": "+964" }
    },
    {
      "key": "notes",
      "header": "الملاحظات",
      "type": "string",
      "cellOptions": {
        "speech": { "lang": "ar-IQ", "interimResults": true, "continuous": false, "mode": "append" }
      }
    },
    {
      "key": "vin",
      "header": "رقم الشاصي (VIN)",
      "type": "string",
      "actions": ["copy", "label"],
      "cellOptions": {
        "ocr": { "taskId": "ocrPlateVin", "isVin": true, "useLocalTesseract": false }
      }
    }
  ]
}
```

- **الإجراءات (`actions`)**: `"copy" | "share" | "call" | "sms" | "email" | "whatsapp" | "print" | "label"`.
- **القيم التلقائية (`autoValue`)**: `"now" | "today" | "currentUser" | "currentLocation" | "counter" | "sequence"` (الخادم هو المرجع النهائي للوقت والمستخدم والتسلسل).
- **الإملاء الصوتي (`speech`)**: يستخدم Web Speech API ولا يُدّعى دعم لهجة عراقية رسمياً؛ يجب الاختبار على الأجهزة.
- **قراءة النص من صورة (`ocr`)**: تمر عبر `ai-assist` وجدول المراجعة البشرية إلزامياً قبل الحفظ؛ يُفضَّل الباركود/QR لقراءة `VIN`.

## 10. الموارد التجريبية المترابطة (`server/demoDb/`)

يدعم الخادم التجريبي `server.ts` خمسة موارد متوافقة مع `api-contract.yaml v0.8.0`:
- `branches`: الفروع والورش (`name`, `city`, `phone`, `email`, `location`).
- `customers`: العملاء (`name`, `phone`, `email`, `city`, `branchId`).
- `vehicles`: المركبات (`plateNumber`, `vin`, `make`, `model`, `year`, `customerId`, `photo`).
- `workOrders`: أوامر الشغل (`orderNo`, `title`, `status`, `priority`, `urgent`, `laborHours`, `totalCost`, `dueDate`, `vehicleId`, `customerId`, `branchId`, `barcode`, `catalogUrl`, `photo`, `attachment`, `voiceNote`, `videoClip`, `signature`, `location`, `assignedTech`, `internalNotes`).
- `records`: عرض موحّد (Joined View) يدمج `workOrders` مع `vehicles` و`customers` و`branches` ويعكس التعديلات مباشرة عبر `POST /api/batch`.



