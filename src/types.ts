export interface Category {
  id: string | number;
  title: string;
  titleEn: string;
}

export interface Post {
  id: string | number;
  title: string;
  content: string;
  status: "published" | "draft" | "rejected";
  categoryId: string | number;
  views: number;
  featured: boolean;
  internalNotes?: string;
  createdAt: string;
}

export interface StatsResponse {
  totalPosts: number;
  publishedCount: number;
  draftCount: number;
  rejectedCount: number;
  totalCategories: number;
  totalViews: number;
  serverTime: string;
}

export type DemoRole = "admin" | "editor" | "readonly";

export interface UserIdentity {
  id: string | number;
  name: string;
  email: string;
  role: DemoRole | "viewer";
}

export type RefineElementId =
  | "overview"
  | "list"
  | "skFilters"
  | "skResponsiveTable"
  | "skDataTable"
  | "skShowcase"
  | "show"
  | "create"
  | "edit"
  | "delete"
  | "relations"
  | "custom"
  | "auth"
  | "access"
  | "notifications"
  | "i18n";
