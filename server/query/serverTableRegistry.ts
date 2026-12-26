/** Server-side table registry attaching Drizzle pgTable instances to shared descriptive definitions. */
import type { AnyPgTable } from "drizzle-orm/pg-core";
import {
  TABLE_REGISTRY,
  resolveTableName,
  type TableDefinition,
} from "../../shared/tableRegistry.ts";
import { branches, customers, vehicles, workOrders } from "../../src/db/schema.ts";

export interface ServerTableDef extends TableDefinition {
  drizzleTable: AnyPgTable;
}

const DRIZZLE_TABLES: Record<string, AnyPgTable> = {
  work_orders: workOrders,
  vehicles,
  customers,
  branches,
};

export const SERVER_TABLE_REGISTRY: Record<string, ServerTableDef> = {};

for (const [name, def] of Object.entries(TABLE_REGISTRY)) {
  const drizzleTable = DRIZZLE_TABLES[name];
  if (drizzleTable) {
    SERVER_TABLE_REGISTRY[name] = { ...def, drizzleTable };
  }
}

export function getServerTableDef(rawName: string): ServerTableDef | undefined {
  const canonical = resolveTableName(rawName);
  return SERVER_TABLE_REGISTRY[canonical];
}

export function listServerTableDefs(): ServerTableDef[] {
  return Object.values(SERVER_TABLE_REGISTRY);
}

/** Registers a table definition dynamically (useful for extensions and integration tests). */
export function registerServerTable(def: ServerTableDef): void {
  TABLE_REGISTRY[def.name] = {
    name: def.name,
    label: def.label,
    labelEn: def.labelEn,
    primaryKey: def.primaryKey,
    columns: def.columns,
    suggest: def.suggest,
    permissions: def.permissions,
  };
  SERVER_TABLE_REGISTRY[def.name] = def;
}

/** Unregisters a dynamically added table definition (useful for test cleanup). */
export function unregisterServerTable(name: string): void {
  delete TABLE_REGISTRY[name];
  delete SERVER_TABLE_REGISTRY[name];
}
