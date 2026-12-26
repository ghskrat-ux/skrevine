/** Resource definition builders for api-contract.yaml v0.8.0 (GET /api/resources/:resource). */
import type { BranchRow, CustomerRow, DemoResourceName, EffectiveUser, VehicleRow } from "./types.ts";

const LIMITS = {
  maxPerPage: 200,
  defaultPerPage: 25,
  maxSort: 3,
  maxFilterConditions: 10,
  maxQChars: 100,
  maxBatchOps: 100,
};

export function buildResourceDefinition(
  resource: DemoResourceName,
  user: EffectiveUser,
  refs: { branches: BranchRow[]; customers: CustomerRow[]; vehicles: VehicleRow[] }
) {
  const role = user.role;

  if (resource === "records" || resource === "workOrders") {
    return {
      resource,
      primaryKey: "id",
      sensitiveFields: ["internalNotes"],
      limits: LIMITS,
      table_settings: {
        features: ["actions", "autoValue", "speech", "ocr", "aiAssist"],
        defaultCountryCode: "+964",
      },
      fields: {
        id: { name: "id", type: "int", label: "المعرف", labelEn: "ID", read: true, write: false, filterable: ["eq", "ne", "in"], sortable: true },
        orderNo: { name: "orderNo", type: "barcode", label: "رقم الأمر", labelEn: "Order No", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true, autoValue: { kind: "counter", prefix: "WO-2026-" } },
        title: { name: "title", type: "string", label: "الخدمة", labelEn: "Service", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        notes: { name: "notes", type: "string", label: "الملاحظات", labelEn: "Notes", read: true, write: true, filterable: ["like"], searchable: true },
        status: {
          name: "status",
          type: "string",
          label: "الحالة",
          labelEn: "Status",
          read: true,
          write: true,
          filterable: ["eq", "ne", "in"],
          sortable: true,
          options: [
            { label: "مفتوح", labelEn: "Open", value: "open" },
            { label: "قيد التنفيذ", labelEn: "In Progress", value: "in_progress" },
            { label: "مكتمل", labelEn: "Completed", value: "completed" },
            { label: "ملغي", labelEn: "Cancelled", value: "cancelled" },
          ],
        },
        priority: {
          name: "priority",
          type: "string",
          label: "الأولوية",
          labelEn: "Priority",
          read: true,
          write: true,
          filterable: ["eq", "ne", "in"],
          sortable: true,
          options: [
            { label: "منخفضة", labelEn: "Low", value: "low" },
            { label: "عادية", labelEn: "Normal", value: "normal" },
            { label: "عاجلة", labelEn: "High", value: "high" },
          ],
        },
        urgent: { name: "urgent", type: "bool", label: "مستعجل", labelEn: "Urgent", read: true, write: true, filterable: ["eq", "ne"], sortable: true },
        laborHours: { name: "laborHours", type: "decimal", label: "ساعات العمل", labelEn: "Hours", read: true, write: true, filterable: ["eq", "gt", "gte", "lt", "lte"], sortable: true },
        totalCost: { name: "totalCost", type: "decimal", label: "التكلفة", labelEn: "Cost", read: role !== "readonly", write: role === "admin", filterable: role === "readonly" ? false : ["eq", "gt", "gte", "lt", "lte"], sortable: role !== "readonly" },
        dueDate: { name: "dueDate", type: "date", label: "تاريخ التسليم", labelEn: "Due Date", read: true, write: true, filterable: ["eq", "gt", "gte", "lt", "lte"], sortable: true },
        createdAt: { name: "createdAt", type: "date", label: "تاريخ الإنشاء", labelEn: "Created At", read: true, write: false, filterable: ["eq", "gt", "gte", "lt", "lte"], sortable: true, autoValue: "today" },
        branchId: { name: "branchId", type: "int", label: "الفرع", labelEn: "Branch", read: true, write: true, filterable: ["eq", "in"], sortable: true, options: refs.branches.map((b) => ({ label: b.name, labelEn: b.name, value: String(b.id) })) },
        customerId: { name: "customerId", type: "int", label: "العميل", labelEn: "Customer", read: true, write: true, filterable: ["eq", "in"], sortable: true, options: refs.customers.map((c) => ({ label: c.name, labelEn: c.name, value: String(c.id) })) },
        vehicleId: { name: "vehicleId", type: "int", label: "المركبة", labelEn: "Vehicle", read: true, write: true, filterable: ["eq", "in"], sortable: true, options: refs.vehicles.map((v) => ({ label: `${v.make} ${v.model} (${v.plateNumber})`, labelEn: `${v.make} ${v.model}`, value: String(v.id) })) },
        barcode: { name: "barcode", type: "barcode", label: "الباركود", labelEn: "Barcode", read: true, write: true, filterable: ["eq", "like"], searchable: true },
        catalogUrl: { name: "catalogUrl", type: "string", label: "رابط الكتالوج", labelEn: "Catalog URL", read: true, write: true },
        photo: { name: "photo", type: "image", label: "صورة المركبة", labelEn: "Photo", read: true, write: true, accept: "image/*", maxSizeMB: 5, storage: { provider: "inline", maxSizeMB: 5 } },
        attachment: { name: "attachment", type: "file", label: "التقرير (PDF)", labelEn: "Report", read: true, write: true, accept: ".pdf,.docx", maxSizeMB: 10, storage: { provider: "inline", maxSizeMB: 10 } },
        voiceNote: { name: "voiceNote", type: "audio", label: "ملاحظة صوتية", labelEn: "Voice Note", read: true, write: true, maxDurationSec: 180, storage: { provider: "inline", maxSizeMB: 10 } },
        videoClip: { name: "videoClip", type: "video", label: "فيديو الفحص", labelEn: "Inspection Video", read: true, write: true, maxDurationSec: 120, storage: { provider: "inline", maxSizeMB: 25 } },
        signature: { name: "signature", type: "signature", label: "التوقيع", labelEn: "Signature", read: true, write: true, storage: { provider: "inline", maxSizeMB: 2 } },
        location: { name: "location", type: "location", label: "الموقع", labelEn: "Location", read: true, write: true, geo: { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000, watch: false } },
        assignedTech: { name: "assignedTech", type: "string", label: "الفني المسؤول", labelEn: "Technician", read: true, write: true, searchable: true, autoValue: { kind: "currentUser", userProperty: "name" } },
        internalNotes: { name: "internalNotes", type: "string", label: "ملاحظات داخلية", labelEn: "Internal Notes", read: role !== "readonly", write: role === "admin", sensitive: true },
        ...(resource === "records"
          ? {
              vehiclePlate: { name: "vehiclePlate", type: "string", label: "اللوحة", labelEn: "Plate", read: true, write: false, searchable: true },
              vin: { name: "vin", type: "barcode", label: "رقم الشاصي (VIN)", labelEn: "VIN", read: true, write: false, searchable: true },
              customerName: { name: "customerName", type: "string", label: "اسم العميل", labelEn: "Customer", read: true, write: false, searchable: true },
              customerPhone: { name: "customerPhone", type: "string", label: "الهاتف", labelEn: "Phone", read: true, write: false, searchable: true },
              branchName: { name: "branchName", type: "string", label: "الفرع", labelEn: "Branch", read: true, write: false, searchable: true },
            }
          : {}),
      },
    };
  }

  if (resource === "vehicles") {
    return {
      resource: "vehicles",
      primaryKey: "id",
      limits: LIMITS,
      fields: {
        id: { name: "id", type: "int", read: true, write: false, filterable: ["eq", "in"], sortable: true },
        plateNumber: { name: "plateNumber", type: "string", label: "رقم اللوحة", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        vin: { name: "vin", type: "barcode", label: "رقم الشاصي (VIN)", read: true, write: true, required: true, filterable: ["eq", "like"], searchable: true },
        make: { name: "make", type: "string", label: "الشركة", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        model: { name: "model", type: "string", label: "الموديل", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        year: { name: "year", type: "int", label: "السنة", read: true, write: true, filterable: ["eq", "gt", "lt"], sortable: true },
        customerId: { name: "customerId", type: "int", label: "المالك", read: true, write: true, filterable: ["eq", "in"], options: refs.customers.map((c) => ({ label: c.name, value: String(c.id) })) },
        photo: { name: "photo", type: "image", label: "الصورة", read: true, write: true },
      },
    };
  }

  if (resource === "customers") {
    return {
      resource: "customers",
      primaryKey: "id",
      limits: LIMITS,
      fields: {
        id: { name: "id", type: "int", read: true, write: false, filterable: ["eq", "in"], sortable: true },
        name: { name: "name", type: "string", label: "الاسم", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        phone: { name: "phone", type: "string", label: "الهاتف", read: true, write: true, filterable: ["like"], searchable: true },
        email: { name: "email", type: "string", label: "البريد", read: true, write: true, filterable: ["like"], searchable: true },
        city: { name: "city", type: "string", label: "المدينة", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
        branchId: { name: "branchId", type: "int", label: "الفرع", read: true, write: true, filterable: ["eq", "in"], options: refs.branches.map((b) => ({ label: b.name, value: String(b.id) })) },
      },
    };
  }

  return {
    resource: "branches",
    primaryKey: "id",
    limits: LIMITS,
    fields: {
      id: { name: "id", type: "int", read: true, write: false, filterable: ["eq", "in"], sortable: true },
      name: { name: "name", type: "string", label: "اسم الفرع", read: true, write: true, required: true, filterable: ["eq", "like"], sortable: true, searchable: true },
      city: { name: "city", type: "string", label: "المدينة", read: true, write: true, filterable: ["eq", "like"], sortable: true, searchable: true },
      phone: { name: "phone", type: "string", label: "الهاتف", read: true, write: true, searchable: true },
      email: { name: "email", type: "string", label: "البريد", read: true, write: true, searchable: true },
      location: { name: "location", type: "location", label: "الموقع", read: true, write: true },
    },
  };
}
