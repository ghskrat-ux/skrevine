/** Drizzle PostgreSQL repository for branches, customers, vehicles, workOrders, and joined records. */
import { asc, eq, sql } from "drizzle-orm";
import {
  INITIAL_BRANCHES,
  INITIAL_CUSTOMERS,
  INITIAL_VEHICLES,
  INITIAL_WORK_ORDERS,
} from "../../server/demoDb/seed.ts";
import type {
  BranchRow,
  CustomerRow,
  DemoResourceName,
  UnifiedRecordRow,
  VehicleRow,
  WorkOrderPriority,
  WorkOrderRow,
  WorkOrderStatus,
} from "../../server/demoDb/types.ts";
import { db } from "./index.ts";
import { branches, customers, vehicles, workOrders } from "./schema.ts";

type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error("Database query failed. Please try again later.", { cause: error });
}

const DEFAULT_MEDIA = (url: string, name: string, mime: string, size: number) => ({
  url,
  name,
  mime,
  size,
});

const DEFAULT_LOCATION = { lat: 33.3152, lng: 44.3661, accuracy: 15, timestamp: Date.now() };

function mapWorkOrder(row: typeof workOrders.$inferSelect): WorkOrderRow {
  return {
    ...row,
    status: (["open", "in_progress", "completed", "cancelled"].includes(row.status)
      ? row.status
      : "open") as WorkOrderStatus,
    priority: (["low", "normal", "high"].includes(row.priority)
      ? row.priority
      : "normal") as WorkOrderPriority,
  };
}

function buildUnifiedRow(
  wo: typeof workOrders.$inferSelect,
  v: typeof vehicles.$inferSelect | null,
  c: typeof customers.$inferSelect | null,
  b: typeof branches.$inferSelect | null,
): UnifiedRecordRow {
  const mapped = mapWorkOrder(wo);
  return {
    ...mapped,
    vehiclePlate: v?.plateNumber ?? "—",
    vehicleLabel: v ? `${v.make} ${v.model} ${v.year}` : "—",
    vin: v?.vin ?? "",
    customerName: c?.name ?? "—",
    customerPhone: c?.phone ?? "",
    customerEmail: c?.email ?? "",
    branchName: b?.name ?? "—",
    branchCity: b?.city ?? "",
  };
}

export async function getRefs(executor: DbExecutor = db): Promise<{
  branches: BranchRow[];
  customers: CustomerRow[];
  vehicles: VehicleRow[];
}> {
  try {
    const [b, c, v] = await Promise.all([
      executor.select().from(branches).orderBy(asc(branches.id)),
      executor.select().from(customers).orderBy(asc(customers.id)),
      executor.select().from(vehicles).orderBy(asc(vehicles.id)),
    ]);
    return { branches: b, customers: c, vehicles: v };
  } catch (error) {
    wrapDbError("getRefs", error);
  }
}

export async function getStats() {
  try {
    const [[bCount], [cCount], [vCount], [wAgg]] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(branches),
      db.select({ count: sql<number>`count(*)::int` }).from(customers),
      db.select({ count: sql<number>`count(*)::int` }).from(vehicles),
      db
        .select({
          count: sql<number>`count(*)::int`,
          totalCost: sql<number>`coalesce(sum(${workOrders.totalCost}), 0)::float8`,
        })
        .from(workOrders),
    ]);
    return {
      branches: bCount?.count ?? 0,
      customers: cCount?.count ?? 0,
      vehicles: vCount?.count ?? 0,
      workOrders: wAgg?.count ?? 0,
      totalCost: wAgg?.totalCost ?? 0,
    };
  } catch (error) {
    wrapDbError("getStats", error);
  }
}

export async function getRowById(
  resource: DemoResourceName,
  id: string | number,
  executor: DbExecutor = db,
): Promise<Record<string, any> | null> {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  try {
    if (resource === "records") {
      const [joined] = await executor
        .select({ wo: workOrders, v: vehicles, c: customers, b: branches })
        .from(workOrders)
        .leftJoin(vehicles, eq(workOrders.vehicleId, vehicles.id))
        .leftJoin(customers, eq(workOrders.customerId, customers.id))
        .leftJoin(branches, eq(workOrders.branchId, branches.id))
        .where(eq(workOrders.id, numId));
      return joined ? buildUnifiedRow(joined.wo, joined.v, joined.c, joined.b) : null;
    }
    if (resource === "workOrders") {
      const [row] = await executor.select().from(workOrders).where(eq(workOrders.id, numId));
      return row ? mapWorkOrder(row) : null;
    }
    if (resource === "vehicles") {
      const [row] = await executor.select().from(vehicles).where(eq(vehicles.id, numId));
      return row ?? null;
    }
    if (resource === "customers") {
      const [row] = await executor.select().from(customers).where(eq(customers.id, numId));
      return row ?? null;
    }
    const [row] = await executor.select().from(branches).where(eq(branches.id, numId));
    return row ?? null;
  } catch (error) {
    wrapDbError(`getRowById:${resource}`, error);
  }
}

export async function createRow(
  resource: DemoResourceName,
  item: Record<string, any>,
  executor: DbExecutor = db,
): Promise<Record<string, any>> {
  try {
    if (resource === "branches") {
      const [row] = await executor
        .insert(branches)
        .values({
          name: String(item.name ?? "").trim(),
          city: String(item.city ?? "بغداد").trim(),
          phone: String(item.phone ?? "").trim(),
          email: String(item.email ?? "").trim(),
          location: item.location ?? DEFAULT_LOCATION,
        })
        .returning();
      return row;
    }

    if (resource === "customers") {
      const [firstBranch] = await executor.select({ id: branches.id }).from(branches).orderBy(asc(branches.id)).limit(1);
      const [row] = await executor
        .insert(customers)
        .values({
          name: String(item.name ?? "").trim(),
          phone: String(item.phone ?? "").trim(),
          email: String(item.email ?? "").trim(),
          city: String(item.city ?? "بغداد").trim(),
          branchId: Number(item.branchId) || firstBranch?.id || 1,
        })
        .returning();
      return row;
    }

    if (resource === "vehicles") {
      const [firstCustomer] = await executor.select({ id: customers.id }).from(customers).orderBy(asc(customers.id)).limit(1);
      const [row] = await executor
        .insert(vehicles)
        .values({
          plateNumber: String(item.plateNumber ?? "").trim(),
          vin: String(item.vin ?? "").trim().toUpperCase(),
          make: String(item.make ?? "").trim(),
          model: String(item.model ?? "").trim(),
          year: Number(item.year) || new Date().getFullYear(),
          customerId: Number(item.customerId) || firstCustomer?.id || 1,
          photo: item.photo ?? DEFAULT_MEDIA("/demo-media/car-1.svg", "vehicle.svg", "image/svg+xml", 572),
        })
        .returning();
      return row;
    }

    const [[firstVehicle], [firstCustomer], [firstBranch]] = await Promise.all([
      executor.select({ id: vehicles.id }).from(vehicles).orderBy(asc(vehicles.id)).limit(1),
      executor.select({ id: customers.id }).from(customers).orderBy(asc(customers.id)).limit(1),
      executor.select({ id: branches.id }).from(branches).orderBy(asc(branches.id)).limit(1),
    ]);
    const suffix = String(Date.now()).slice(-4);
    const [created] = await executor
      .insert(workOrders)
      .values({
        orderNo: String(item.orderNo ?? `WO-2026-${suffix}`).trim(),
        title: String(item.title ?? "أمر شغل جديد").trim(),
        notes: String(item.notes ?? "").trim(),
        status: ["open", "in_progress", "completed", "cancelled"].includes(item.status) ? item.status : "open",
        priority: ["low", "normal", "high"].includes(item.priority) ? item.priority : "normal",
        urgent: Boolean(item.urgent),
        laborHours: Number(item.laborHours) || 1,
        totalCost: Number(item.totalCost) || 0,
        createdAt: new Date().toISOString().slice(0, 10),
        dueDate: String(item.dueDate ?? new Date().toISOString().slice(0, 10)),
        vehicleId: Number(item.vehicleId) || firstVehicle?.id || 1,
        customerId: Number(item.customerId) || firstCustomer?.id || 1,
        branchId: Number(item.branchId) || firstBranch?.id || 1,
        barcode: String(item.barcode ?? `WO2026${suffix}`).trim(),
        catalogUrl: String(item.catalogUrl ?? "https://example.iq/catalog").trim(),
        photo: item.photo ?? DEFAULT_MEDIA("/demo-media/car-1.svg", "vehicle.svg", "image/svg+xml", 572),
        attachment: item.attachment ?? DEFAULT_MEDIA("/demo-media/report.pdf", `inspection-${suffix}.pdf`, "application/pdf", 599),
        voiceNote: item.voiceNote ?? { ...DEFAULT_MEDIA("/demo-media/voice-note.mp3", `voice-${suffix}.mp3`, "audio/mpeg", 8490), duration: 2 },
        videoClip: item.videoClip ?? { ...DEFAULT_MEDIA("/demo-media/inspection-clip.mp4", `clip-${suffix}.mp4`, "video/mp4", 29696), duration: 2 },
        signature: item.signature ?? DEFAULT_MEDIA("/demo-media/sig-1.svg", `signature-${suffix}.svg`, "image/svg+xml", 380),
        location: item.location ?? DEFAULT_LOCATION,
        assignedTech: String(item.assignedTech ?? "سارة المنصور"),
        internalNotes: item.internalNotes ? String(item.internalNotes) : "",
      })
      .returning();

    if (resource === "records") {
      return (await getRowById("records", created.id, executor)) ?? mapWorkOrder(created);
    }
    return mapWorkOrder(created);
  } catch (error) {
    wrapDbError(`createRow:${resource}`, error);
  }
}

export async function updateRow(
  resource: DemoResourceName,
  id: string | number,
  patch: Record<string, any>,
  executor: DbExecutor = db,
): Promise<Record<string, any> | null> {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;

  try {
    if (resource === "branches") {
      const update: Partial<typeof branches.$inferInsert> = {};
      if (patch.name !== undefined) update.name = String(patch.name).trim();
      if (patch.city !== undefined) update.city = String(patch.city).trim();
      if (patch.phone !== undefined) update.phone = String(patch.phone).trim();
      if (patch.email !== undefined) update.email = String(patch.email).trim();
      if (patch.location !== undefined) update.location = patch.location;
      if (Object.keys(update).length === 0) return await getRowById("branches", numId, executor);
      const [row] = await executor.update(branches).set(update).where(eq(branches.id, numId)).returning();
      return row ?? null;
    }

    if (resource === "customers") {
      const update: Partial<typeof customers.$inferInsert> = {};
      if (patch.name !== undefined) update.name = String(patch.name).trim();
      if (patch.phone !== undefined) update.phone = String(patch.phone).trim();
      if (patch.email !== undefined) update.email = String(patch.email).trim();
      if (patch.city !== undefined) update.city = String(patch.city).trim();
      if (patch.branchId !== undefined) update.branchId = Number(patch.branchId);
      if (Object.keys(update).length === 0) return await getRowById("customers", numId, executor);
      const [row] = await executor.update(customers).set(update).where(eq(customers.id, numId)).returning();
      return row ?? null;
    }

    if (resource === "vehicles") {
      const update: Partial<typeof vehicles.$inferInsert> = {};
      if (patch.plateNumber !== undefined) update.plateNumber = String(patch.plateNumber).trim();
      if (patch.vin !== undefined) update.vin = String(patch.vin).trim().toUpperCase();
      if (patch.make !== undefined) update.make = String(patch.make).trim();
      if (patch.model !== undefined) update.model = String(patch.model).trim();
      if (patch.year !== undefined) update.year = Number(patch.year);
      if (patch.customerId !== undefined) update.customerId = Number(patch.customerId);
      if (patch.photo !== undefined) update.photo = patch.photo;
      if (Object.keys(update).length === 0) return await getRowById("vehicles", numId, executor);
      const [row] = await executor.update(vehicles).set(update).where(eq(vehicles.id, numId)).returning();
      return row ?? null;
    }

    const update: Partial<typeof workOrders.$inferInsert> = {};
    if (patch.orderNo !== undefined) update.orderNo = String(patch.orderNo).trim();
    if (patch.title !== undefined) update.title = String(patch.title).trim();
    if (patch.notes !== undefined) update.notes = String(patch.notes);
    if (patch.status !== undefined && ["open", "in_progress", "completed", "cancelled"].includes(patch.status)) {
      update.status = patch.status;
    }
    if (patch.priority !== undefined && ["low", "normal", "high"].includes(patch.priority)) {
      update.priority = patch.priority;
    }
    if (patch.urgent !== undefined) update.urgent = Boolean(patch.urgent);
    if (patch.laborHours !== undefined) update.laborHours = Number(patch.laborHours);
    if (patch.totalCost !== undefined) update.totalCost = Number(patch.totalCost);
    if (patch.dueDate !== undefined) update.dueDate = String(patch.dueDate);
    if (patch.vehicleId !== undefined) update.vehicleId = Number(patch.vehicleId);
    if (patch.customerId !== undefined) update.customerId = Number(patch.customerId);
    if (patch.branchId !== undefined) update.branchId = Number(patch.branchId);
    if (patch.barcode !== undefined) update.barcode = String(patch.barcode).trim();
    if (patch.catalogUrl !== undefined) update.catalogUrl = String(patch.catalogUrl).trim();
    if (patch.photo !== undefined) update.photo = patch.photo;
    if (patch.attachment !== undefined) update.attachment = patch.attachment;
    if (patch.voiceNote !== undefined) update.voiceNote = patch.voiceNote;
    if (patch.videoClip !== undefined) update.videoClip = patch.videoClip;
    if (patch.signature !== undefined) update.signature = patch.signature;
    if (patch.location !== undefined) update.location = patch.location;
    if (patch.assignedTech !== undefined) update.assignedTech = String(patch.assignedTech);
    if (patch.internalNotes !== undefined) update.internalNotes = String(patch.internalNotes);

    if (Object.keys(update).length === 0) return await getRowById(resource, numId, executor);
    const [updated] = await executor.update(workOrders).set(update).where(eq(workOrders.id, numId)).returning();
    if (!updated) return null;
    if (resource === "records") {
      return (await getRowById("records", updated.id, executor)) ?? mapWorkOrder(updated);
    }
    return mapWorkOrder(updated);
  } catch (error) {
    wrapDbError(`updateRow:${resource}`, error);
  }
}

export async function deleteRow(
  resource: DemoResourceName,
  id: string | number,
  executor: DbExecutor = db,
): Promise<Record<string, any> | null> {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  try {
    if (resource === "branches") {
      const [removed] = await executor.delete(branches).where(eq(branches.id, numId)).returning();
      return removed ?? null;
    }
    if (resource === "customers") {
      const [removed] = await executor.delete(customers).where(eq(customers.id, numId)).returning();
      return removed ?? null;
    }
    if (resource === "vehicles") {
      const [removed] = await executor.delete(vehicles).where(eq(vehicles.id, numId)).returning();
      return removed ?? null;
    }
    const existing = resource === "records" ? await getRowById("records", numId, executor) : null;
    const [removed] = await executor.delete(workOrders).where(eq(workOrders.id, numId)).returning();
    if (!removed) return null;
    return existing ?? mapWorkOrder(removed);
  } catch (error) {
    wrapDbError(`deleteRow:${resource}`, error);
  }
}

export async function resetAndSeedDatabase() {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(workOrders);
      await tx.delete(vehicles);
      await tx.delete(customers);
      await tx.delete(branches);

      await tx.insert(branches).values(INITIAL_BRANCHES);
      await tx.insert(customers).values(INITIAL_CUSTOMERS);
      await tx.insert(vehicles).values(INITIAL_VEHICLES);
      await tx.insert(workOrders).values(
        INITIAL_WORK_ORDERS.map((w) => ({
          ...w,
          internalNotes: w.internalNotes ?? "",
        })),
      );

      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('branches', 'id'), (SELECT coalesce(max(id), 1) FROM branches), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('customers', 'id'), (SELECT coalesce(max(id), 1) FROM customers), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('vehicles', 'id'), (SELECT coalesce(max(id), 1) FROM vehicles), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('work_orders', 'id'), (SELECT coalesce(max(id), 1) FROM work_orders), true)`);
    });
    return await getStats();
  } catch (error) {
    wrapDbError("resetAndSeedDatabase", error);
  }
}
