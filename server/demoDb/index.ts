/** In-memory relational demo database manager with live joined projection for `records`. */
import { INITIAL_BRANCHES, INITIAL_CUSTOMERS, INITIAL_VEHICLES, INITIAL_WORK_ORDERS } from "./seed.ts";
import type {
  BranchRow,
  CustomerRow,
  DemoResourceName,
  UnifiedRecordRow,
  VehicleRow,
  WorkOrderRow,
} from "./types.ts";

export type * from "./types.ts";
export { DEMO_USERS } from "./seed.ts";
export { buildResourceDefinition } from "./resourceDefs.ts";

export const DEMO_RESOURCES: readonly DemoResourceName[] = [
  "records",
  "workOrders",
  "vehicles",
  "customers",
  "branches",
] as const;

export function isDemoResource(name: string): name is DemoResourceName {
  return (DEMO_RESOURCES as readonly string[]).includes(name);
}

export class DemoDatabase {
  branches: BranchRow[] = structuredClone(INITIAL_BRANCHES);
  customers: CustomerRow[] = structuredClone(INITIAL_CUSTOMERS);
  vehicles: VehicleRow[] = structuredClone(INITIAL_VEHICLES);
  workOrders: WorkOrderRow[] = structuredClone(INITIAL_WORK_ORDERS);

  reset(): void {
    this.branches = structuredClone(INITIAL_BRANCHES);
    this.customers = structuredClone(INITIAL_CUSTOMERS);
    this.vehicles = structuredClone(INITIAL_VEHICLES);
    this.workOrders = structuredClone(INITIAL_WORK_ORDERS);
  }

  snapshot() {
    return {
      branches: structuredClone(this.branches),
      customers: structuredClone(this.customers),
      vehicles: structuredClone(this.vehicles),
      workOrders: structuredClone(this.workOrders),
    };
  }

  restore(snap: ReturnType<DemoDatabase["snapshot"]>): void {
    this.branches = snap.branches;
    this.customers = snap.customers;
    this.vehicles = snap.vehicles;
    this.workOrders = snap.workOrders;
  }

  nextId(list: Array<{ id: number }>): number {
    return list.reduce((max, r) => (r.id > max ? r.id : max), 0) + 1;
  }

  joinWorkOrder(wo: WorkOrderRow): UnifiedRecordRow {
    const vehicle = this.vehicles.find((v) => v.id === wo.vehicleId) ?? this.vehicles[0];
    const customer =
      this.customers.find((c) => c.id === wo.customerId) ??
      this.customers.find((c) => c.id === vehicle?.customerId) ??
      this.customers[0];
    const branch =
      this.branches.find((b) => b.id === wo.branchId) ??
      this.branches.find((b) => b.id === customer?.branchId) ??
      this.branches[0];

    return {
      ...wo,
      vehiclePlate: vehicle?.plateNumber ?? "—",
      vehicleLabel: vehicle ? `${vehicle.make} ${vehicle.model} ${vehicle.year}` : "—",
      vin: vehicle?.vin ?? "",
      customerName: customer?.name ?? "—",
      customerPhone: customer?.phone ?? "",
      customerEmail: customer?.email ?? "",
      branchName: branch?.name ?? "—",
      branchCity: branch?.city ?? "",
    };
  }

  getRows(resource: DemoResourceName): Array<Record<string, any>> {
    if (resource === "records") return this.workOrders.map((wo) => this.joinWorkOrder(wo));
    if (resource === "workOrders") return [...this.workOrders];
    if (resource === "vehicles") return [...this.vehicles];
    if (resource === "customers") return [...this.customers];
    return [...this.branches];
  }

  createRow(resource: DemoResourceName, item: Record<string, any>): Record<string, any> {
    if (resource === "branches") {
      const row: BranchRow = {
        id: Number(item.id) || this.nextId(this.branches),
        name: String(item.name ?? "").trim(),
        city: String(item.city ?? "بغداد").trim(),
        phone: String(item.phone ?? "").trim(),
        email: String(item.email ?? "").trim(),
        location: item.location ?? { lat: 33.3152, lng: 44.3661, accuracy: 15, timestamp: Date.now() },
      };
      this.branches.push(row);
      return row;
    }

    if (resource === "customers") {
      const row: CustomerRow = {
        id: Number(item.id) || this.nextId(this.customers),
        name: String(item.name ?? "").trim(),
        phone: String(item.phone ?? "").trim(),
        email: String(item.email ?? "").trim(),
        city: String(item.city ?? "بغداد").trim(),
        branchId: Number(item.branchId) || this.branches[0]?.id || 1,
      };
      this.customers.push(row);
      return row;
    }

    if (resource === "vehicles") {
      const row: VehicleRow = {
        id: Number(item.id) || this.nextId(this.vehicles),
        plateNumber: String(item.plateNumber ?? "").trim(),
        vin: String(item.vin ?? "").trim().toUpperCase(),
        make: String(item.make ?? "").trim(),
        model: String(item.model ?? "").trim(),
        year: Number(item.year) || new Date().getFullYear(),
        customerId: Number(item.customerId) || this.customers[0]?.id || 1,
        photo: item.photo ?? { url: "/demo-media/car-1.svg", name: "vehicle.svg", mime: "image/svg+xml", size: 572 },
      };
      this.vehicles.push(row);
      return row;
    }

    const id = Number(item.id) || this.nextId(this.workOrders);
    const wo: WorkOrderRow = {
      id,
      orderNo: String(item.orderNo ?? `WO-2026-${String(id).padStart(3, "0")}`).trim(),
      title: String(item.title ?? "أمر شغل جديد").trim(),
      notes: String(item.notes ?? "").trim(),
      status: ["open", "in_progress", "completed", "cancelled"].includes(item.status) ? item.status : "open",
      priority: ["low", "normal", "high"].includes(item.priority) ? item.priority : "normal",
      urgent: Boolean(item.urgent),
      laborHours: Number(item.laborHours) || 1,
      totalCost: Number(item.totalCost) || 0,
      createdAt: new Date().toISOString().slice(0, 10),
      dueDate: String(item.dueDate ?? new Date().toISOString().slice(0, 10)),
      vehicleId: Number(item.vehicleId) || this.vehicles[0]?.id || 1,
      customerId: Number(item.customerId) || this.customers[0]?.id || 1,
      branchId: Number(item.branchId) || this.branches[0]?.id || 1,
      barcode: String(item.barcode ?? `WO2026${String(id).padStart(3, "0")}`).trim(),
      catalogUrl: String(item.catalogUrl ?? "https://example.iq/catalog").trim(),
      photo: item.photo ?? { url: "/demo-media/car-1.svg", name: "vehicle.svg", mime: "image/svg+xml", size: 572 },
      attachment: item.attachment ?? { url: "/demo-media/report.pdf", name: `inspection-${id}.pdf`, mime: "application/pdf", size: 599 },
      voiceNote: item.voiceNote ?? { url: "/demo-media/voice-note.mp3", name: `voice-${id}.mp3`, mime: "audio/mpeg", size: 8490, duration: 2 },
      videoClip: item.videoClip ?? { url: "/demo-media/inspection-clip.mp4", name: `clip-${id}.mp4`, mime: "video/mp4", size: 29696, duration: 2 },
      signature: item.signature ?? { url: "/demo-media/sig-1.svg", name: `signature-${id}.svg`, mime: "image/svg+xml", size: 380 },
      location: item.location ?? { lat: 33.3152, lng: 44.3661, accuracy: 15, timestamp: Date.now() },
      assignedTech: String(item.assignedTech ?? "سارة المنصور"),
      internalNotes: item.internalNotes ? String(item.internalNotes) : "",
    };
    this.workOrders.unshift(wo);
    return resource === "records" ? this.joinWorkOrder(wo) : wo;
  }

  updateRow(resource: DemoResourceName, id: string | number, patch: Record<string, any>): Record<string, any> | null {
    const storeKey = resource === "records" ? "workOrders" : resource;
    const list = this[storeKey] as Array<Record<string, any>>;
    const idx = list.findIndex((r) => String(r.id) === String(id));
    if (idx === -1) return null;
    const next = { ...list[idx], ...patch, id: list[idx].id };
    list[idx] = next;
    return resource === "records" ? this.joinWorkOrder(next as WorkOrderRow) : next;
  }

  deleteRow(resource: DemoResourceName, id: string | number): Record<string, any> | null {
    const storeKey = resource === "records" ? "workOrders" : resource;
    const list = this[storeKey] as Array<Record<string, any>>;
    const idx = list.findIndex((r) => String(r.id) === String(id));
    if (idx === -1) return null;
    const [removed] = list.splice(idx, 1);
    return resource === "records" ? this.joinWorkOrder(removed as WorkOrderRow) : removed;
  }
}
