# سجل التغييرات (`CHANGELOG.md`)

## 2026-12-19 — قاعدة البيانات المترابطة والجدول الموحّد وحذف الأمثلة القديمة
- **الملخص**: إنشاء قاعدة بيانات تجريبية مترابطة لنظام صيانة المركبات مكوّنة من 4 جداول (`branches`, `customers`, `vehicles`, `workOrders`) وجدول موحّد (`records`) يعرض كافة البيانات وأنواع الخلايا والوسائط (صورة، فيديو، صوت، توقيع، ملف PDF، باركود، VIN، موقع GPS، أزرار اتصال/واتساب/رسائل/بريد، نسخ، مشاركة، طباعة، ملصقات QR/Barcode، إملاء صوتي، OCR بمراجعة بشرية، وقيم تلقائية) باستخدام وسائط محلية غير متصلة بالإنترنت في `public/demo-media/`. تم حذف جميع الأمثلة القديمة المتفرقة في `src/components/`.
- **الملفات المضافة**:
  - `server/demoDb/` (`types.ts`, `seed.ts`, `resourceDefs.ts`, `index.ts`, `README.md`, `__tests__/demoDb.test.ts`)
  - `src/workspace/` (`types.ts`, `unifiedColumns.tsx`, `relatedColumns.tsx`, `RoleSwitcher.tsx`, `UnifiedRecordsView.tsx`, `RelatedTableView.tsx`, `MediaToolsPanel.tsx`, `README.md`)
  - `public/demo-media/` (`car-1.svg`, `car-2.svg`, `car-3.svg`, `sig-1.svg`, `sig-2.svg`, `report.pdf`, `voice-note.mp3`, `inspection-clip.mp4`)
  - `docs/CHANGELOG.md`, `docs/DEPENDENCIES.md`, `docs/STATE.md`
- **الملفات المعدّلة**: `server.ts`, `src/App.tsx`, `src/sk/table/__tests__/render.test.tsx`, `framework-blueprint/README.md`, `framework-blueprint/SERVER_MESSAGE_CONTRACT.md`, `framework-blueprint/AI_PROMPT.md`, `framework-blueprint/llms.txt`.
- **الملفات المحذوفة**: جميع ملفات `src/components/*.tsx` القديمة (17 ملف مثال متفرق).

## 2026-12-19 — إجراءات الوسائط والقيم التلقائية والصوت وOCR وأدوات الصور
- **الملخص**: إضافة المجلدات `src/sk/media/actions/`، `defaults/`، `speech/`، `ocr/`، و`image-tools/` مع تسجيلها في `registry.ts` وكشف القدرات في `capabilities.ts`، وإضافة اختبارات Vitest وتحديث التوثيق.
- **الملفات**: `src/sk/media/**`, `package.json`, `framework-blueprint/*`.
