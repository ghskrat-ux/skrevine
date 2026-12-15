/**
 * مثال مرجعي بسيط (Reference Example)
 *
 * ما يجب أن يحتويه مجلد examples/:
 * ملف قصير جداً (20-40 سطراً) يوضح للمطور والذكاء الاصطناعي:
 * - كيف يتم استيراد المكونات من الفهرس (index.ts).
 * - كيف يتم تمرير مزود البيانات والموارد إلى المكون الجذري.
 * - كيف تُستخدم الخطافات داخل صفحة بسيطة.
 */

import React from "react";
import { MyFrameworkRoot, type SimpleDataProvider } from "../index";

const exampleDataProvider: SimpleDataProvider = {
  getList: async ({ resource }) => {
    const res = await fetch(`/api/${resource}`);
    const data = await res.json();
    return { data, total: data.length };
  },
  getOne: async ({ resource, id }) => {
    const res = await fetch(`/api/${resource}/${id}`);
    return { data: await res.json() };
  },
  create: async ({ resource, values }) => {
    const res = await fetch(`/api/${resource}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    return { data: await res.json() };
  },
  update: async ({ resource, id, values }) => {
    const res = await fetch(`/api/${resource}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    return { data: await res.json() };
  },
  deleteOne: async ({ resource, id }) => {
    const res = await fetch(`/api/${resource}/${id}`, { method: "DELETE" });
    return { data: await res.json() };
  },
};

export const BasicAppExample: React.FC = () => {
  return (
    <MyFrameworkRoot
      dataProvider={exampleDataProvider}
      resources={[{ name: "posts" }]}
    >
      <div>ضَع هنا صفحات التطبيق التي تستخدم خطافات الإطار.</div>
    </MyFrameworkRoot>
  );
};
