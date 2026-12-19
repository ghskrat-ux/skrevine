// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { z } from "zod";
import {
  SkAiPromptForm,
  SkAiResponseWizard,
  classifyTask,
  skBuildPrompt,
  skExtractJson,
  skMergeAiTasks,
  skValidateAiResult,
  type SkAiTaskDef,
} from "../index";
import { skResolveFeatures } from "../../table/access/skResolveFeatures";
import type { SkEffectiveAccess, SkResourceDefinition, SkResponsiveColumn } from "../../table/core/types";

const POSTS_DEF: SkResourceDefinition = {
  resource: "posts",
  primaryKey: "id",
  sensitiveFields: ["internalNotes"],
  table_settings: {
    features: ["aiAssist"],
  },
  fields: {
    id: { name: "id", type: "int", read: true, write: false },
    title: { name: "title", type: "string", read: true, write: true },
    status: {
      name: "status",
      type: "string",
      read: true,
      write: true,
      options: [
        { label: "منشور", value: "published" },
        { label: "مسودة", value: "draft" },
      ],
    },
    views: { name: "views", type: "int", read: true, write: true, min: 0, max: 10000 },
    readonlyCode: { name: "readonlyCode", type: "string", read: true, write: false },
    internalNotes: { name: "internalNotes", type: "string", read: true, write: false, sensitive: true },
  },
};

const COLUMNS: SkResponsiveColumn[] = [
  { key: "id", header: "ID" },
  { key: "title", header: "Title" },
  { key: "status", header: "Status" },
  { key: "views", header: "Views" },
  { key: "readonlyCode", header: "Code" },
  { key: "internalNotes", header: "Notes", sensitive: true },
];

const ROWS = [
  { id: 1, title: "Hello", status: "draft", views: 10, readonlyCode: "R1", internalNotes: "secret" },
  { id: 2, title: "World", status: "published", views: 50, readonlyCode: "R2", internalNotes: "top" },
];

describe("src/sk/ai-assist", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("extracts JSON from markdown fences, surrounding prose, and detects truncated JSON", () => {
    const fenced = 'Here is the result:\n```json\n[{"id":1,"title":"Updated"}]\n```\nHope this helps!';
    expect(skExtractJson(fenced, false)).toMatchObject({
      ok: true,
      data: [{ id: 1, title: "Updated" }],
    });

    const prose = 'Sure! Output below: {"rows":[{"id":2,"status":"published"}]} Done.';
    expect(skExtractJson(prose, false)).toMatchObject({
      ok: true,
      data: { rows: [{ id: 2, status: "published" }] },
    });

    const truncated = '```json\n[{"id":1,"title":"cut off"';
    expect(skExtractJson(truncated, false)).toMatchObject({
      ok: false,
      errorCode: "TRUNCATED_JSON",
    });

    expect(skExtractJson("no json at all", false)).toMatchObject({
      ok: false,
      errorCode: "NO_JSON_FOUND",
    });
  });

  it("excludes sensitive columns and splits prompts when exceeding maxRows", () => {
    const manyRows = Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      title: `Item ${i + 1}`,
      status: "draft",
      views: i * 10,
      readonlyCode: `C${i}`,
      internalNotes: "NEVER_LEAK_THIS",
    }));

    const batches = skBuildPrompt({
      task: classifyTask,
      userPrompt: "Classify items",
      rows: manyRows,
      columns: COLUMNS,
      selectedColumnKeys: ["title", "status", "internalNotes"],
      resourceDefinition: POSTS_DEF,
      maxRows: 2,
      maxChars: 5000,
      isAr: false,
    });

    expect(batches).toHaveLength(3);
    expect(batches[0].prompt).toContain("Batch 1 of 3");
    expect(batches[0].prompt).not.toContain("NEVER_LEAK_THIS");
    expect(batches[0].prompt).toContain('"id": 1');
    expect(batches[0].prompt).toContain("Return valid JSON ONLY");
  });

  it("validates schema, enum, range, unknown id, read-only and sensitive fields and builds repair prompt", () => {
    const strictTask: SkAiTaskDef = {
      id: "strict",
      label: "Strict",
      mode: "update",
      template: "Update rows",
      responseSchemaDescription: '[{ "id": number, "status": "published" | "draft", "views": number }]',
      schema: z.array(
        z.object({
          id: z.number(),
          status: z.string().optional(),
          views: z.number().optional(),
          readonlyCode: z.string().optional(),
          internalNotes: z.string().optional(),
        })
      ),
    };

    const badReply = JSON.stringify([
      { id: 999, status: "bogus", views: -5, readonlyCode: "HACK", internalNotes: "leak" },
    ]);

    const res = skValidateAiResult({
      rawInput: badReply,
      task: strictTask,
      existingRows: ROWS,
      columns: COLUMNS,
      resourceDefinition: POSTS_DEF,
      allowedWritableFields: ["title", "status", "views"],
      canCreate: false,
      canUpdate: true,
      isAr: false,
    });

    expect(res.ok).toBe(false);
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain("UNKNOWN_ID");
    expect(codes).toContain("INVALID_ENUM");
    expect(codes).toContain("OUT_OF_RANGE");
    expect(codes).toContain("READ_ONLY_FIELD");
    expect(codes).toContain("SENSITIVE_FIELD");
    expect(res.repairPrompt).toContain("UNKNOWN_ID");
    expect(res.repairPrompt).toContain("INVALID_ENUM");
    expect(res.repairPrompt).toContain("valid JSON ONLY");

    const schemaErrRes = skValidateAiResult({
      rawInput: '[{"id":"not-a-number"}]',
      task: strictTask,
      existingRows: ROWS,
      columns: COLUMNS,
      resourceDefinition: POSTS_DEF,
      isAr: false,
    });
    expect(schemaErrRes.ok).toBe(false);
    expect(schemaErrRes.issues[0].code).toBe("SCHEMA_ERROR");
  });

  it("gates aiAssist feature through skResolveFeatures and supports server ai_tasks", () => {
    const readonlyAccess: SkEffectiveAccess = {
      userId: "u-ro",
      permissions: ["posts.list", "posts.show"],
    };
    const editorAccess: SkEffectiveAccess = {
      userId: "u-ed",
      permissions: ["posts.list", "posts.show", "posts.edit"],
    };

    const roResolved = skResolveFeatures({
      requestedFeatures: { aiAssist: true },
      resource: "posts",
      access: readonlyAccess,
      resourceDefinition: POSTS_DEF,
      columns: COLUMNS,
      isLocalMode: false,
    });
    expect(roResolved.features.aiAssist).toEqual({ enabled: false, reason: "no_permission" });

    const edResolved = skResolveFeatures({
      requestedFeatures: {}, // enabled via table_settings.features: ["aiAssist"]
      resource: "posts",
      access: editorAccess,
      resourceDefinition: POSTS_DEF,
      columns: COLUMNS,
      isLocalMode: false,
    });
    expect(edResolved.features.aiAssist).toEqual({ enabled: true, reason: "allowed" });

    const merged = skMergeAiTasks([
      {
        id: "serverPriority",
        label: "أولوية",
        template: "Assign priority",
        mode: "update",
        responseSchema: { status: { type: "enum", values: ["published", "draft"], required: true } },
      },
    ]);
    expect(merged.some((t) => t.id === "serverPriority")).toBe(true);
  });

  it("mounts SkAiPromptForm and SkAiResponseWizard without update loops and requires confirmation", () => {
    const onProceed = vi.fn();
    render(
      <SkAiPromptForm
        isOpen={true}
        tasks={[classifyTask]}
        visibleRows={ROWS}
        columns={COLUMNS}
        resourceDefinition={POSTS_DEF}
        isAr={false}
        onClose={vi.fn()}
        onProceedToPaste={onProceed}
      />
    );
    expect(screen.getByLabelText("Prompt preview")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Paste AI Reply/i }));
    expect(onProceed).toHaveBeenCalledTimes(1);

    cleanup();

    const onLocalApply = vi.fn();
    render(
      <SkAiResponseWizard
        isOpen={true}
        task={classifyTask}
        existingRows={ROWS}
        columns={COLUMNS}
        resourceDefinition={POSTS_DEF}
        allowedWritableFields={["title", "status", "views"]}
        isAr={false}
        onLocalApply={onLocalApply}
        onClose={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("AI response JSON"), {
      target: { value: '[{"id":1,"title":"Updated Title"}]' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze & Review" }));
    expect(onLocalApply).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Continue to Confirm/i }));
    expect(onLocalApply).not.toHaveBeenCalled();
  });
});
