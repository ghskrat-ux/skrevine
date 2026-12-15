/**
 * فهرس الإطار الرئيسي (Framework Entry Point / Barrel File)
 *
 * ما يجب أن يحتويه هذا الملف:
 * 1. تعريف الواجهات الأساسية (Types / Interfaces) للمزودات والخطافات.
 * 2. تصدير المكون الجذري (Root Provider Component) وجميع الخطافات (Hooks) من مكان واحد.
 * 3. تعليقات JSDoc قصيرة فوق كل عنصر تشرح وظيفته وأمثلة استخدامه، لأن أدوات التطوير
 *    والذكاء الاصطناعي تقرأ هذا الفهرس أولاً لفهم طريقة عمل الإطار.
 */

import type React from "react";

export interface FrameworkResource {
  name: string;
  endpoint?: string;
}

export interface SimpleDataProvider {
  getList: (params: { resource: string; page?: number; pageSize?: number }) => Promise<{ data: unknown[]; total: number }>;
  getOne: (params: { resource: string; id: string | number }) => Promise<{ data: unknown }>;
  create: (params: { resource: string; values: Record<string, unknown> }) => Promise<{ data: unknown }>;
  update: (params: { resource: string; id: string | number; values: Record<string, unknown> }) => Promise<{ data: unknown }>;
  deleteOne: (params: { resource: string; id: string | number }) => Promise<{ data: unknown }>;
}

export interface FrameworkRootProps {
  dataProvider: SimpleDataProvider;
  resources: FrameworkResource[];
  children: React.ReactNode;
}

/**
 * المكون الجذري الذي يربط التطبيق بمزود البيانات والموارد.
 * استبدل هذا التصريح بالتنفيذ الفعلي عند بناء إطارك.
 */
export const MyFrameworkRoot: React.FC<FrameworkRootProps> = ({ children }) => {
  return children as React.ReactElement;
};
