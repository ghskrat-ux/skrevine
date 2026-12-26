/** PostgreSQL schema definition (Drizzle ORM) for the relational workshop maintenance database. */
import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { DemoLocationValue, DemoMediaValue } from "../../server/demoDb/types.ts";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  role: text("role").notNull().default("admin"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const branches = pgTable(
  "branches",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    city: text("city").notNull().default("بغداد"),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    location: jsonb("location").$type<DemoLocationValue>().notNull(),
  },
  (table) => [
    index("branches_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
    index("branches_city_trgm_idx").using("gin", table.city.op("gin_trgm_ops")),
    index("branches_phone_trgm_idx").using("gin", table.phone.op("gin_trgm_ops")),
    index("branches_email_trgm_idx").using("gin", table.email.op("gin_trgm_ops")),
  ],
);

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    city: text("city").notNull().default("بغداد"),
    branchId: integer("branch_id")
      .references(() => branches.id, { onDelete: "restrict" })
      .notNull(),
  },
  (table) => [
    index("customers_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
    index("customers_phone_trgm_idx").using("gin", table.phone.op("gin_trgm_ops")),
    index("customers_email_trgm_idx").using("gin", table.email.op("gin_trgm_ops")),
    index("customers_city_trgm_idx").using("gin", table.city.op("gin_trgm_ops")),
  ],
);

export const vehicles = pgTable(
  "vehicles",
  {
    id: serial("id").primaryKey(),
    plateNumber: text("plate_number").notNull(),
    vin: text("vin").notNull(),
    make: text("make").notNull().default(""),
    model: text("model").notNull().default(""),
    year: integer("year").notNull(),
    customerId: integer("customer_id")
      .references(() => customers.id, { onDelete: "restrict" })
      .notNull(),
    photo: jsonb("photo").$type<DemoMediaValue>().notNull(),
  },
  (table) => [
    index("vehicles_plate_number_trgm_idx").using("gin", table.plateNumber.op("gin_trgm_ops")),
    index("vehicles_vin_trgm_idx").using("gin", table.vin.op("gin_trgm_ops")),
    index("vehicles_make_trgm_idx").using("gin", table.make.op("gin_trgm_ops")),
    index("vehicles_model_trgm_idx").using("gin", table.model.op("gin_trgm_ops")),
  ],
);

export const workOrders = pgTable(
  "work_orders",
  {
    id: serial("id").primaryKey(),
    orderNo: text("order_no").notNull(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("open"),
    priority: text("priority").notNull().default("normal"),
    urgent: boolean("urgent").notNull().default(false),
    laborHours: doublePrecision("labor_hours").notNull().default(1),
    totalCost: doublePrecision("total_cost").notNull().default(0),
    createdAt: text("created_at").notNull(),
    dueDate: text("due_date").notNull(),
    vehicleId: integer("vehicle_id")
      .references(() => vehicles.id, { onDelete: "restrict" })
      .notNull(),
    customerId: integer("customer_id")
      .references(() => customers.id, { onDelete: "restrict" })
      .notNull(),
    branchId: integer("branch_id")
      .references(() => branches.id, { onDelete: "restrict" })
      .notNull(),
    barcode: text("barcode").notNull().default(""),
    catalogUrl: text("catalog_url").notNull().default(""),
    photo: jsonb("photo").$type<DemoMediaValue>().notNull(),
    attachment: jsonb("attachment").$type<DemoMediaValue>().notNull(),
    voiceNote: jsonb("voice_note").$type<DemoMediaValue>().notNull(),
    videoClip: jsonb("video_clip").$type<DemoMediaValue>().notNull(),
    signature: jsonb("signature").$type<DemoMediaValue>().notNull(),
    location: jsonb("location").$type<DemoLocationValue>().notNull(),
    assignedTech: text("assigned_tech").notNull().default(""),
    internalNotes: text("internal_notes").notNull().default(""),
  },
  (table) => [
    index("work_orders_order_no_trgm_idx").using("gin", table.orderNo.op("gin_trgm_ops")),
    index("work_orders_title_trgm_idx").using("gin", table.title.op("gin_trgm_ops")),
    index("work_orders_notes_trgm_idx").using("gin", table.notes.op("gin_trgm_ops")),
    index("work_orders_barcode_trgm_idx").using("gin", table.barcode.op("gin_trgm_ops")),
    index("work_orders_assigned_tech_trgm_idx").using("gin", table.assignedTech.op("gin_trgm_ops")),
  ],
);

export const branchesRelations = relations(branches, ({ many }) => ({
  customers: many(customers),
  workOrders: many(workOrders),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  branch: one(branches, {
    fields: [customers.branchId],
    references: [branches.id],
  }),
  vehicles: many(vehicles),
  workOrders: many(workOrders),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  customer: one(customers, {
    fields: [vehicles.customerId],
    references: [customers.id],
  }),
  workOrders: many(workOrders),
}));

export const workOrdersRelations = relations(workOrders, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [workOrders.vehicleId],
    references: [vehicles.id],
  }),
  customer: one(customers, {
    fields: [workOrders.customerId],
    references: [customers.id],
  }),
  branch: one(branches, {
    fields: [workOrders.branchId],
    references: [branches.id],
  }),
}));
