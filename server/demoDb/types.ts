/** Shared relational schema types for the workshop maintenance demo database. */

export type DemoRole = "admin" | "editor" | "readonly";
export type DemoResourceName = "records" | "workOrders" | "vehicles" | "customers" | "branches";

export interface DemoMediaValue {
  url: string;
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
}

export interface DemoLocationValue {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export interface BranchRow {
  id: number;
  name: string;
  city: string;
  phone: string;
  email: string;
  location: DemoLocationValue;
}

export interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  email: string;
  city: string;
  branchId: number;
}

export interface VehicleRow {
  id: number;
  plateNumber: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  customerId: number;
  photo: DemoMediaValue;
}

export type WorkOrderStatus = "open" | "in_progress" | "completed" | "cancelled";
export type WorkOrderPriority = "low" | "normal" | "high";

export interface WorkOrderRow {
  id: number;
  orderNo: string;
  title: string;
  notes: string;
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  urgent: boolean;
  laborHours: number;
  totalCost: number;
  createdAt: string;
  dueDate: string;
  vehicleId: number;
  customerId: number;
  branchId: number;
  barcode: string;
  catalogUrl: string;
  photo: DemoMediaValue;
  attachment: DemoMediaValue;
  voiceNote: DemoMediaValue;
  videoClip: DemoMediaValue;
  signature: DemoMediaValue;
  location: DemoLocationValue;
  assignedTech: string;
  internalNotes?: string;
}

/** Flat joined projection combining workOrders + vehicles + customers + branches. */
export interface UnifiedRecordRow {
  id: number;
  orderNo: string;
  title: string;
  notes: string;
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  urgent: boolean;
  laborHours: number;
  totalCost: number;
  createdAt: string;
  dueDate: string;
  barcode: string;
  catalogUrl: string;
  photo: DemoMediaValue;
  attachment: DemoMediaValue;
  voiceNote: DemoMediaValue;
  videoClip: DemoMediaValue;
  signature: DemoMediaValue;
  location: DemoLocationValue;
  assignedTech: string;
  internalNotes?: string;
  // Joined from vehicles
  vehicleId: number;
  vehiclePlate: string;
  vehicleLabel: string;
  vin: string;
  // Joined from customers
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  // Joined from branches
  branchId: number;
  branchName: string;
  branchCity: string;
}

export interface EffectiveUser {
  userId: string;
  name: string;
  email: string;
  role: DemoRole;
  permissions: string[];
  deny: string[];
  scope: Record<string, unknown>;
}
