/** Workspace view identifiers and shared types mirroring server/demoDb. */
import type { SkLocationValue, SkMediaValue } from "../sk";

export type WorkspaceSectionId =
  | "unified"
  | "workOrders"
  | "vehicles"
  | "customers"
  | "branches"
  | "tools";

export interface UnifiedRecord {
  [key: string]: unknown;
  id: number;
  orderNo: string;
  title: string;
  notes: string;
  status: "open" | "in_progress" | "completed" | "cancelled";
  priority: "low" | "normal" | "high";
  urgent: boolean;
  laborHours: number;
  totalCost: number;
  createdAt: string;
  dueDate: string;
  barcode: string;
  catalogUrl: string;
  photo: SkMediaValue;
  attachment: SkMediaValue;
  voiceNote: SkMediaValue;
  videoClip: SkMediaValue;
  signature: SkMediaValue;
  location: SkLocationValue;
  assignedTech: string;
  internalNotes?: string;
  vehicleId: number;
  vehiclePlate: string;
  vehicleLabel: string;
  vin: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  branchId: number;
  branchName: string;
  branchCity: string;
}
