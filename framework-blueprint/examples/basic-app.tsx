/**
 * مثال مرجعي بسيط (Reference Example) لاستخدام إضافة `sk` فوق `@refinedev/core`.
 * يوضّح استيراد المزودات والمكوّنات من الفهرس العام فقط دون الغوص في الكود الداخلي.
 */
import React from "react";
import { Refine } from "@refinedev/core";
import {
  SkDataTable,
  skCreateAccessControlProvider,
  skCreateDataProvider,
  type SkResponsiveColumn,
} from "../index";

const dataProvider = skCreateDataProvider({ apiUrl: "/api" });
const accessControlProvider = skCreateAccessControlProvider({ apiUrl: "/api" });

const columns: SkResponsiveColumn[] = [
  { key: "id", header: "المعرف", priority: 1 },
  { key: "title", header: "العنوان", priority: 1, cellType: "text" },
  { key: "status", header: "الحالة", priority: 2, cellType: "badge" },
];

export const BasicAppExample: React.FC = () => (
  <Refine
    dataProvider={dataProvider}
    accessControlProvider={accessControlProvider}
    resources={[{ name: "posts" }]}
  >
    <SkDataTable
      resource="posts"
      columns={columns}
      features={{
        sorting: true,
        filters: true,
        search: true,
        pagination: true,
        selection: "multiple",
        export: ["csv", "xlsx"],
        rowActions: true,
        create: true,
        import: true,
        bulkEdit: true,
      }}
    />
  </Refine>
);
