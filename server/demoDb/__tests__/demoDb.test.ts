import { describe, expect, it } from "vitest";
import { DemoDatabase, DEMO_USERS, buildResourceDefinition } from "../index";
import { skValidateVin } from "../../../src/sk/media/ocr/vinValidator";

describe("DemoDatabase relational integrity", () => {
  it("joins workOrders, vehicles, customers, and branches into records with all media fields", () => {
    const db = new DemoDatabase();
    const records = db.getRows("records");
    expect(records.length).toBeGreaterThanOrEqual(5);

    const first = records[0];
    expect(first.customerName).toBeTruthy();
    expect(first.vehiclePlate).toBeTruthy();
    expect(first.branchName).toBeTruthy();
    expect(first.photo?.url).toMatch(/^\/demo-media\//);
    expect(first.attachment?.url).toMatch(/^\/demo-media\//);
    expect(first.voiceNote?.url).toMatch(/^\/demo-media\//);
    expect(first.videoClip?.url).toMatch(/^\/demo-media\//);
    expect(first.signature?.url).toMatch(/^\/demo-media\//);
    expect(typeof first.location?.lat).toBe("number");
  });

  it("propagates updates through the unified records view to workOrders and supports rollback", () => {
    const db = new DemoDatabase();
    const snap = db.snapshot();
    const updated = db.updateRow("records", 1, { title: "Updated Service" });
    expect(updated?.title).toBe("Updated Service");
    expect(db.workOrders.find((w) => w.id === 1)?.title).toBe("Updated Service");

    db.restore(snap);
    expect(db.workOrders.find((w) => w.id === 1)?.title).not.toBe("Updated Service");
  });

  it("contains valid ISO 3779 vehicle VINs and masks sensitive fields for readonly users", () => {
    const db = new DemoDatabase();
    for (const v of db.vehicles) {
      expect(skValidateVin(v.vin).valid).toBe(true);
    }

    const readonlyDef = buildResourceDefinition("records", DEMO_USERS.readonly, {
      branches: db.branches,
      customers: db.customers,
      vehicles: db.vehicles,
    });
    const fields = readonlyDef.fields as unknown as Record<string, { read?: boolean }>;
    expect(fields.internalNotes.read).toBe(false);
    expect(fields.totalCost.read).toBe(false);
  });
});
