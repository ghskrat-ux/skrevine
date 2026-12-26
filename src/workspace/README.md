# `src/workspace` — واجهة قاعدة البيانات المترابطة والجدول الموحّد

يستبدل هذا المجلد جميع الأمثلة القديمة المتفرقة في `src/components/` بواجهة موحّدة لنظام صيانة المركبات تعرض:
- **`UnifiedRecordsView.tsx`**: الجدول الموحّد (`records`) الذي يضم نتائج الربط من الجداول الأربعة مع جميع أنواع الخلايا (`text`, `number`, `currency`, `date`, `badge`, `boolean`, `link`, `barcode`, `image`, `file`, `audio`, `video`, `signature`, `location`) وإجراءات النسخ والمشاركة والتواصل والطباعة وملصقات QR/Barcode.
- **`RelatedTableView.tsx`**: عرض مستقل لكل من الجداول المترابطة الأربعة (`workOrders`, `vehicles`, `customers`, `branches`).
- **`MediaToolsPanel.tsx`**: مختبر تفاعلي لاختبار الإملاء الصوتي، قراءة VIN/OCR مع المراجعة البشرية، القيم التلقائية، حقول الوسائط الستة، الموقع الجغرافي، وهياكل أدوات الصور.
- **`RoleSwitcher.tsx`**: تبديل الأدوار (`admin` / `editor` / `readonly`) لاختبار صلاحيات السيرفر وإخفاء الحقول الحساسة (`internalNotes`).
- **`unifiedColumns.tsx` و`relatedColumns.tsx`**: تعريفات الأعمدة فقط دون أي منطق داخل `SkDataTable.tsx`.
