# `src/sk/media/geo/` — تحديد الموقع الجغرافي (Geolocation)

وحدة مستقلة لتحديد الموقع الجغرافي داخل `sk/media` تدعم الويب وCapacitor خلف واجهة محوّل موحّدة (`SkGeoAdapter`) مع تسجيل النوع `location` في `src/sk/media/registry.ts`.

## البنية
- `types.ts`: نوع القيمة المخزّنة `SkLocationValue` (`{ lat, lng, accuracy, timestamp }`)، أنواع الأخطاء، الخيارات الافتراضية (`enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 60000`, `watch: false`)، ودوال التحقق الآمن `skIsLocationValue` / `skParseLocationValue` / `skSafeMapUrl`.
- `adapters/web.ts`: يغلّف `navigator.geolocation` مع فحص السياق الآمن (`HTTPS` / `localhost`) وسياسة `Permissions-Policy`.
- `adapters/capacitor.ts`: تحميل ديناميكي اختياري لـ `@capacitor/geolocation` مع رجوع تلقائي للويب إن لم تكن الإضافة مثبّتة.
- `adapters/index.ts`: يختار المحوّل المناسب تلقائياً (`skGetGeoAdapter`).
- `skUseGeolocation.ts`: خطاف React يطلب الإذن عند الاستدعاء الصريح فقط وينظّف `watchPosition` عند التفكيك (لا تتبّع في الخلفية).
- `SkLocationButton.tsx`: زر مستقل (`>= 44px`).
- `SkLocationField.tsx`: حقل جاهز للنماذج يعرض الدقة بالمتر ورابط الخريطة (`OpenStreetMap`) وزر مسح وبديل إدخال يدوي للإحداثيات.

## إضافة محوّل أو نوع موقع جديد
1. أنشئ ملفاً في `adapters/` يطبّق `SkGeoAdapter` (`kind`, `getCurrentPosition`, `watchPosition`, `clearWatch`).
2. اربطه في `adapters/index.ts` وفق شرط بيئة التشغيل.
3. لإضافة نوع حقل جديد مبني على الموقع، سجّله عبر `skRegisterMediaField("custom_location", Component)` في `src/sk/media/registry.ts`.

## المشاكل المعروفة
- **HTTP غير الآمن:** تمنع المتصفحات `navigator.geolocation` خارج `HTTPS` أو `localhost`؛ يعرض المكوّن رسالة واضحة ويفتح الإدخال اليدوي تلقائياً.
- **Permissions-Policy / iframe:** قد تحظر الصفحة الأب ميزة `geolocation` عبر الترويسة أو `allow="geolocation"`.
- **دقة الأجهزة المكتبية والداخلية:** تكون `accuracy` مرتفعة (مئات الأمتار) عند `enableHighAccuracy: false` أو داخل المباني.
- **Capacitor:** إضافة `@capacitor/geolocation` اختيارية وغير مثبّتة مسبقاً لتقليل الحجم على الويب؛ عند بناء تطبيق أصلي يُنصح بتثبيتها وتشغيل `cap sync`.
