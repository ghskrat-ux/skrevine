/** Column definitions for tables defined in shared/tableRegistry.ts, with generic fallback generation. */
import React from "react";
import { TABLE_REGISTRY, resolveTableName } from "../../shared/tableRegistry";
import { SkContactActions, type SkResponsiveColumn } from "../sk";

export function buildRelatedColumns(
  resource: string,
  isAr: boolean,
): SkResponsiveColumn<Record<string, any>>[] {
  const canonical = resolveTableName(resource);

  if (canonical === "branches") {
    return [
      { key: "id", header: "#", priority: 3, cellType: "number" },
      { key: "name", header: isAr ? "اسم الفرع" : "Branch Name", priority: 1, cellType: "text" },
      { key: "city", header: isAr ? "المدينة" : "City", priority: 1, cellType: "text" },
      {
        key: "phone",
        header: isAr ? "الهاتف" : "Phone",
        priority: 2,
        cellType: "text",
        render: (row) => (
          <SkContactActions
            phone={String(row.phone ?? "")}
            email={String(row.email ?? "")}
            kinds={["call", "whatsapp", "email"]}
            showRawValue
            isAr={isAr}
            compact
          />
        ),
      },
      { key: "location", header: isAr ? "الموقع" : "Location", priority: 2, cellType: "location" },
    ];
  }

  if (canonical === "customers") {
    return [
      { key: "id", header: "#", priority: 3, cellType: "number" },
      { key: "name", header: isAr ? "اسم العميل" : "Customer Name", priority: 1, cellType: "text" },
      { key: "city", header: isAr ? "المدينة" : "City", priority: 2, cellType: "text" },
      {
        key: "phone",
        header: isAr ? "التواصل" : "Contact",
        priority: 1,
        cellType: "text",
        render: (row) => (
          <SkContactActions
            phone={String(row.phone ?? "")}
            email={String(row.email ?? "")}
            kinds={["call", "sms", "whatsapp", "email"]}
            showRawValue
            isAr={isAr}
            compact
          />
        ),
      },
      { key: "branchId", header: isAr ? "الفرع #" : "Branch #", priority: 3, cellType: "number" },
    ];
  }

  if (canonical === "vehicles") {
    return [
      { key: "photo", header: isAr ? "الصورة" : "Photo", priority: 1, cellType: "image" },
      { key: "plateNumber", header: isAr ? "اللوحة" : "Plate", priority: 1, cellType: "text" },
      { key: "vin", header: "VIN", priority: 2, cellType: "barcode" },
      { key: "make", header: isAr ? "الشركة" : "Make", priority: 2, cellType: "text" },
      { key: "model", header: isAr ? "الموديل" : "Model", priority: 2, cellType: "text" },
      { key: "year", header: isAr ? "السنة" : "Year", priority: 3, cellType: "number" },
      { key: "customerId", header: isAr ? "المالك #" : "Owner #", priority: 3, cellType: "number" },
    ];
  }

  if (canonical === "work_orders") {
    return [
      { key: "orderNo", header: isAr ? "رقم الأمر" : "Order #", priority: 1, cellType: "barcode" },
      { key: "title", header: isAr ? "الخدمة" : "Service", priority: 1, cellType: "text" },
      {
        key: "status",
        header: isAr ? "الحالة" : "Status",
        priority: 1,
        cellType: "badge",
        cellOptions: {
          badgeMap: {
            open: { label: "مفتوح", labelEn: "Open", color: "sky" },
            in_progress: { label: "قيد التنفيذ", labelEn: "In Progress", color: "amber" },
            completed: { label: "مكتمل", labelEn: "Completed", color: "emerald" },
            cancelled: { label: "ملغي", labelEn: "Cancelled", color: "rose" },
          },
        },
      },
      { key: "totalCost", header: isAr ? "التكلفة" : "Cost", priority: 2, cellType: "currency", cellOptions: { currency: "IQD" } },
      { key: "dueDate", header: isAr ? "التسليم" : "Due Date", priority: 3, cellType: "date" },
      { key: "urgent", header: isAr ? "مستعجل" : "Urgent", priority: 4, cellType: "boolean" },
      { key: "photo", header: isAr ? "صورة" : "Photo", priority: 2, cellType: "image" },
      { key: "voiceNote", header: isAr ? "صوت" : "Voice", priority: 3, cellType: "audio" },
      { key: "videoClip", header: isAr ? "فيديو" : "Video", priority: 2, cellType: "video" },
      { key: "signature", header: isAr ? "توقيع" : "Signature", priority: 2, cellType: "signature" },
      { key: "location", header: isAr ? "الموقع" : "Location", priority: 4, cellType: "location" },
      { key: "internalNotes", header: isAr ? "ملاحظات داخلية" : "Internal", priority: 5, cellType: "text", sensitive: true },
    ];
  }

  // Generic fallback for any newly registered table in shared/tableRegistry.ts
  const def = TABLE_REGISTRY[canonical];
  if (!def) return [];
  return def.columns.map((col) => ({
    key: col.key,
    header: isAr ? col.label : col.labelEn,
    priority: 2,
    cellType:
      col.type === "currency"
        ? "currency"
        : col.type === "number"
          ? "number"
          : col.type === "date"
            ? "date"
            : col.type === "boolean"
              ? "boolean"
              : "text",
  }));
}
