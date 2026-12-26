# `server/demoDb` — قاعدة البيانات التجريبية المترابطة

قاعدة بيانات بسيطة في الذاكرة (مع إمكانية إعادة التعيين عبر `POST /api/reset`) متوافقة تماماً مع عقد `api-contract.yaml v0.8.0` دون إضافة أي حزم قواعد بيانات خارجية.

## الجداول والعلاقات
- `branches`: الفروع والورش (اسم، مدينة، هاتف، بريد، موقع GPS).
- `customers`: العملاء (مرتبطون بـ `branchId`، تتضمن أرقام هواتف بأرقام عربية/هندية لاختبار `phoneUtils`).
- `vehicles`: المركبات (مرتبطة بـ `customerId`، تتضمن أرقام `VIN` حقيقية مطابقة لـ ISO 3779 وصور مركبات).
- `workOrders`: أوامر الشغل (مرتبطة بـ `vehicleId` و`customerId` و`branchId`، وتضم كافة أنواع الوسائط).
- `records`: **الجدول الموحّد (Joined View)** الذي يدمج الجداول الأربعة معاً في عرض واحد قابل للبحث والفرز والفلترة والتعديل والحذف والإنشاء عبر `POST /api/batch`.

## الملفات
- `types.ts`: الأنواع المشتركة للجداول الأربعة وللعرض الموحّد `UnifiedRecordRow`.
- `seed.ts`: بيانات تجريبية واقعية (بغداد، البصرة، أربيل) مع مراجع وسائط محلية في `public/demo-media/`.
- `resourceDefs.ts`: تعريفات `GET /api/resources/:resource` متضمنة `table_settings.features` و`autoValue` و`storage` و`geo`.
- `index.ts`: الصنف `DemoDatabase` وإدارة عمليات الربط وCRUD وsnapshots للتراجع عند `atomic=true`.
