# إضافة `sk` فوق Refine (`src/sk`)

> هذا الملف هو الدليل الرئيسي لإضافة `sk` المبنية فوق `@refinedev/core` والمتوافقة مع عقد السيرفر `api-contract.yaml v0.8.0` على الويب والموبايل (Android و iOS عبر Capacitor).

## 1. نظرة عامة
- طبقة مشتقة باسم `sk` مبنية فوق `@refinedev/core` دون تعديل ملفات Refine الأصلية في `node_modules`.
- بنية معيارية في مجلد واحد `src/sk/table/` مع نقطة تصدير عامة واحدة `src/sk/table/index.ts` (ويعاد تصديرها عبر `src/sk/index.ts`).
- تضم 15 ميزة مستقلة (13 ميزة في `features/` + `import/` + `bulkEdit/`): كل ميزة تعمل كخطاف مستقل يرجع `{ state, actions, enabled }` مع مكون UI الخاص بها، ويمكن استيرادها واستخدامها منفردة بدون `<SkDataTable />`.
- كل ميزة تُفعَّل تلقائياً فقط إذا سمحت صلاحيات المستخدم (`GET /auth/me`) وقدرات الحقول (`GET /resources/:resource`).

## 2. التثبيت والاختبار
```bash
npm install
npm test        # تشغيل اختبارات Vitest لطبقة الصلاحيات والعقد والاستيراد والتعديل الجماعي
npm run lint    # فحص TypeScript
npm run build   # بناء الإنتاج
```

## 3. بنية المجلد `src/sk/table/`
```text
src/sk/table/
  index.ts                      # نقطة التصدير العامة الوحيدة
  core/                         # SkDataTable, skUseTable, types
  ui/                           # SkResponsiveTable, SkRowShowModal, cellRenderer
  contract/                     # skEnvelope, skResourceDefinition, skQueryBuilder, skQueryValidator, skBatch, skDataProvider, skAccessControlProvider
  access/                       # skUseAccess, skCan, skPermissionMap, skResolveFeatures
  features/                     # 13 ميزة مستقلة (hook + UI):
    sorting/ filters/ search/ pagination/ selection/ columns/ density/
    savedViews/ persistence/ export/ rowActions/ bulk/ create/
  import/                       # معالج استيراد Excel/CSV (5 خطوات + كشف التطابق والتعارض + /batch)
  bulkEdit/                     # التعديل الجماعي للحقول القابلة للكتابة مع مسح القيمة وإعادة محاولة الفاشلة
```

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
- المصادقة والتعريف: `POST /auth/login` · `POST /auth/refresh` · `GET /auth/me` · `GET /resources/:resource`.
- ترقيم Cursor مع `per_page` و`after` (مع `meta.next`/`meta.prev` واختياري `?include_total=true`).
- الاستعلام والفلترة: `sort=-views,id` · `q=...` · `filter[field][op]=value` بالعمليات المعتمدة (`eq, ne, gt, gte, lt, lte, in, like`، مع التحقق المسبق عبر `skQueryValidator` لحدود `x-limits`).
- التعديلات والعمليات الجماعية: `POST /batch` (و`?atomic=true`) بحد أقصى 100 عملية لكل دفعة ومعرفات `UUIDv7` وتفسير `OpResult` (`applied | ignored | rejected | rolled_back`).

## 8. فصل المنصة والتحويل لتطبيق موبايل (Capacitor Android / iOS)
- `src/platform/env.ts` يقرأ `VITE_API_URL`، و`platformStorageAdapter` يبدّل تلقائياً بين `@capacitor/preferences` و`localStorage`، و`platformShareFile` يشارك ملفات التصدير على الموبايل.
- `src/styles/sk-base.css` يوفّر دعم RTL/LTR بالخصائص المنطقية، وContainer Queries (`cqi`)، وأهداف لمس `44×44px`، و`dvh`، و`safe-area-inset-*`.

## 9. برومت جاهز لتوجيه الذكاء الاصطناعي (`AI_PROMPT.md`)
- عند توجيه أي أداة ذكاء اصطناعي لاستخدام الإضافة، انسخ البرومت الجاهز من `framework-blueprint/AI_PROMPT.md`.
- يلزم البرومت الذكاء الاصطناعي باستخدام توابع الواجهة العامة من `src/sk` فقط دون الغوص في الكود الداخلي للإضافة، وإظهار ملاحظة واضحة للمستخدم دون تعديل ملفات الإضافة إذا كان الطلب خارج استطاعتها.
