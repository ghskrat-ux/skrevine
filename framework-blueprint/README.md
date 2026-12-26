# إضافة `sk` فوق Refine (`src/sk`)

> هذا الملف هو الدليل الرئيسي لإضافة `sk` المبنية فوق `@refinedev/core` والمتوافقة مع عقد السيرفر `api-contract.yaml v0.8.0` على الويب والموبايل (Android و iOS عبر Capacitor).

## 1. نظرة عامة
- طبقة مشتقة باسم `sk` مبنية فوق `@refinedev/core` دون تعديل ملفات Refine الأصلية في `node_modules`.
- بنية معيارية داخل `src/sk/` تشمل `table/` و`ui/` و`media/` مع نقطة تصدير عامة واحدة `src/sk/index.ts`.
- تضم 15 ميزة مستقلة في الجدول (13 ميزة في `features/` + `import/` + `bulkEdit/`): كل ميزة تعمل كخطاف مستقل يرجع `{ state, actions, enabled }` مع مكون UI الخاص بها، ويمكن استيرادها واستخدامها منفردة بدون `<SkDataTable />`.
- كل ميزة تُفعَّل تلقائياً فقط إذا سمحت صلاحيات المستخدم (`GET /auth/me`) وقدرات الحقول (`GET /resources/:resource`).

## 2. التثبيت والاختبار
```bash
npm install
npm test        # تشغيل اختبارات Vitest لطبقة الصلاحيات والعقد والاستيراد والتعديل الجماعي والوسائط
npm run lint    # فحص TypeScript
npm run build   # بناء الإنتاج
```

## 3. بنية المجلد `src/sk/`
```text
src/sk/
  index.ts                      # نقطة التصدير العامة الوحيدة (table + ui + media)
  ui/                           # skUseFontScale, SkFontScaleControl (تحكم المستخدم بحجم الخط)
  table/
    index.ts                    # نقطة التصدير العامة للجدول
    core/                       # SkDataTable, skUseTable, types
    ui/                         # SkResponsiveTable, SkRowShowModal, cellRenderer
    toolbar/                    # SkToolbar, SkActionGroup, SkOverflowMenu, skUseToolbarActions, skComputeToolbarActions
    contract/                   # skEnvelope, skResourceDefinition, skQueryBuilder, skQueryValidator, skBatch, skDataProvider, skAccessControlProvider
    access/                     # skUseAccess, skCan, skPermissionMap, skResolveFeatures
    features/                   # 13 ميزة مستقلة (hook + UI):
      sorting/ filters/ search/ pagination/ selection/ columns/ density/
      savedViews/ persistence/ export/ rowActions/ bulk/ create/
    import/                     # معالج استيراد Excel/CSV (5 خطوات + كشف التطابق والتعارض + /batch)
    bulkEdit/                   # التعديل الجماعي للحقول القابلة للكتابة مع مسح القيمة وإعادة محاولة الفاشلة
  media/
    index.ts                    # التصدير العام لطبقة الوسائط
    types.ts                    # SkMediaValue, SkMediaFieldType, SkMediaError, SkMediaStorageConfig
    registry.ts                 # سجل أنواع حقول الوسائط (type -> React component)
    capabilities.ts             # كشف القدرات (كاميرا، ميكروفون، BarcodeDetector، HTTPS، Capacitor)
    adapters/                   # types.ts, web.ts, capacitor.ts (تحميل ديناميكي فقط على المنصات الأصلية), index.ts
    fields/                     # SkFileField, SkImageField, SkBarcodeField, SkAudioField, SkVideoField, SkSignatureField
    hooks/                      # skUseMediaPermissions, skUseMediaRecorder, skUseBarcodeScanner, skUseUpload
    targets/                    # types.ts, resolveTarget.ts, skUseScanTarget.ts, SkScanButton.tsx
    utils/                      # compressImage.ts, pickMimeType.ts, validateFile.ts
    ui/                         # SkMediaPreview (يشمل SkUploadProgressBar وSkMediaCell), SkMediaError (يصدّر SkMediaErrorBanner), SkCameraSheet
    __tests__/                  # اختبارات Vitest للوسائط ووجهات المسح ومزوّدات التخزين
```

### ملفات `framework-blueprint/`
| الملف | الغرض |
| --- | --- |
| `AI_PROMPT.md` | برومت جاهز لتوجيه الذكاء الاصطناعي لاستخدام الواجهة العامة فقط ومنع تعديل ملفات `src/sk/`. |
| `llms.txt` | ملخص سريع للواجهات العامة وقواعد الاستخدام للذكاء الاصطناعي. |
| `SERVER_MESSAGE_CONTRACT.md` | عقد رسائل السيرفر لحقول الوسائط (`table_columns`) وبنية `SkMediaValue` وخيارات `scan` و`storage`. |
| `api-contract.yaml` | مواصفات OpenAPI 3.1.0 الإصدار `v0.8.0` للمصادقة والموارد والاستعلام و`/batch` ونقاط رفع الوسائط. |
| `index.ts` | فهرس تصدير عام يعكس الواجهة العامة الحقيقية من `src/sk`. |
| `examples/` | أمثلة تطبيقية مبسطة (مثل `basic-app.tsx`). |

### معايير التصميم الدائمة
- **شريط الأدوات والإفصاح التدريجي**: سطر واحد غير ملتف مع أولويات (`primary | secondary | overflow`) وتجميع الإجراءات المتقاربة وانتقال الباقي تلقائياً إلى `SkOverflowMenu` حسب عرض الحاوية (`ResizeObserver`) دون تجاوز مستويين؛ كما يتمدد `SkRowEditModal` دائماً وجميع النوافذ/القوائم المنبثقة على الشاشات الصغيرة (`<= 640px`) لملء الشاشة.
- **قاعدة أحجام الخطوط**: تُستخدم أحجام الخطوط عبر متغيرات `--sk-text-*` فقط (ولا تُستخدم أحجام ثابتة بالبكسل إلا في حالات موثّقة)، مع تحكم المستخدم في `--sk-font-scale` عبر `SkFontScaleControl` و`skUseFontScale`.
- **التطبيق التجريبي الموحّد**: يستخدم المشروع قاعدة بيانات مترابطة في `server/demoDb/` (`branches`, `customers`, `vehicles`, `workOrders`, والجدول الموحّد `records`) مع واجهة موحّدة في `src/workspace/` ووسائط محلية في `public/demo-media/` (تم حذف جميع الأمثلة القديمة في `src/components/`). راجع `docs/STATE.md` و`docs/CHANGELOG.md` و`docs/DEPENDENCIES.md`.

## 4. البداية السريعة (`SkDataTable`)
أقل إعداد ممكن يتطلب تمرير `columns` و `data` فقط، أو تمرير `resource` للربط مع الخادم وتفعيل الميزات المطلوبة:
```tsx
import { SkDataTable } from "../src/sk";

<SkDataTable
  resource="posts"
  columns={[
    { key: "title", header: "العنوان", cellType: "text" },
    { key: "status", header: "الحالة", cellType: "badge", cellOptions: { badgeMap } },
  ]}
  features={{
    sorting: true,
    filters: true,
    search: true,
    pagination: true,
    selection: "multiple",
    export: ["csv", "xlsx"],
    rowActions: true,
    create: true,
    import: true,
    bulkEdit: true,
  }}
/>
```

## 5. مثال استخدام خطاف ميزة واحدة منفرداً (Standalone Hook)
يمكن لأي مطوّر استيراد ميزة واحدة فقط (مثل `skUseFilters` + `SkColumnFilterRow` أو `skUseImport` + `SkImportWizard`) بدون استخدام `<SkDataTable />`:
```tsx
import { skUseFilters, SkColumnFilterRow } from "../src/sk";

function StandaloneFilterBar() {
  const skFilters = skUseFilters({
    columns: {
      title: { type: "text", operator: "contains", placeholder: "بحث بالعنوان..." },
      status: {
        type: "select",
        operator: "eq",
        options: [
          { label: "منشور", value: "published" },
          { label: "مسودة", value: "draft" },
        ],
      },
    },
  });

  return (
    <table>
      <thead>
        <tr><th>العنوان</th><th>الحالة</th></tr>
        <SkColumnFilterRow
          columns={[{ key: "title", label: "العنوان" }, { key: "status", label: "الحالة" }]}
          skFilters={skFilters}
        />
      </thead>
    </table>
  );
}
```

## 6. الصلاحيات والحقول المحمية (`access/` + `contract/`)
- **`skUseAccess`**: يجلب `GET /auth/me` ويحفظ `{ permissions, deny, scope }` في الذاكرة فقط (بدون تخزين التوكن).
- **`skCan(access, perm)`**: يدعم `"*"` و `"resource.*"` مع أولوية الرفض (`deny` ينتصر دائماً).
- **`skResolveFeatures`**: يحسب تقاطع الميزات المطلوبة مع صلاحيات المستخدم وقدرات الحقول، ويرجع سبب كل ميزة (`allowed | not_requested | no_permission | no_capable_fields`).
- الحقول غير القابلة للقراءة (`read: false`) تُحجب تلقائياً، والحقول للقراءة فقط والحساسة (`write: false` / `sensitive: true`) تُخفى في الإنشاء والتعديل والتعديل الجماعي والاستيراد.

## 7. عقد السيرفر (`api-contract.yaml v0.8.0`)
- مغلف الاستجابة الموحّد: `{ ok: true, data, meta }` أو `{ ok: false, error: { code, message, details, retry_after }, meta }`.
- المصادقة والتعريف: `POST /auth/login` · `POST /auth/refresh` · `GET /auth/me` · `GET /resources/{resource}` (يتضمن `data.limits` للحدود المسماة `x-limits` في وصف العقد).
- القراءة والاستعلام: `GET /{resource}` (مع `per_page`, `after`, `include_total`, `sort`, `q`, `filter[field][op]` بالعمليات `eq, ne, gt, gte, lt, lte, in, like` و`meta.next`/`meta.prev`/`meta.total`) · `GET /{resource}/{id}`.
- التعديلات والعمليات الجماعية: `POST /batch` (و`?atomic=true`) بحد أقصى 100 عملية لكل دفعة ومعرفات `UUIDv7` وتفسير `OpResult` (`applied | ignored | rejected | rolled_back`). تُنفَّذ جميع عمليات الإنشاء والتعديل والحذف في `skDataProvider` عبر `POST /batch`.
- رفع الوسائط (إضافة غير كاسرة للعقد): `POST /uploads` (multipart) · `POST /uploads/presign` (روابط موقّعة). *(غير مثبّتة في الخادم التجريبي `server.ts` وتُستدعى اختيارياً من `skUseUpload` عند ضبط `storage.provider`.)*

## 8. فصل المنصة والتحويل لتطبيق موبايل (Capacitor Android / iOS)
- `src/platform/env.ts` يقرأ `VITE_API_URL`، و`platformStorageAdapter` يبدّل تلقائياً بين `@capacitor/preferences` و`localStorage`، و`platformShareFile` يشارك ملفات التصدير على الموبايل.
- `src/styles/sk-base.css` يوفّر دعم RTL/LTR بالخصائص المنطقية، وContainer Queries (`cqi`)، وأهداف لمس `44×44px`، و`dvh`، و`safe-area-inset-*`.

## 9. برومت جاهز لتوجيه الذكاء الاصطناعي (`AI_PROMPT.md`)
- عند توجيه أي أداة ذكاء اصطناعي لاستخدام الإضافة، انسخ البرومت الجاهز من `framework-blueprint/AI_PROMPT.md`.
- يلزم البرومت الذكاء الاصطناعي باستخدام توابع الواجهة العامة من `src/sk` فقط دون الغوص في الكود الداخلي للإضافة، وإظهار ملاحظة واضحة للمستخدم دون تعديل ملفات الإضافة إذا كان الطلب خارج استطاعتها.
