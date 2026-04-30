import { api } from "./api";
import type { Page, PageWithBlocks } from "./types";

export async function listPages(): Promise<Page[]> {
  const res = await api<{ pages: Page[] }>("/admin/pages");
  return res.pages;
}

export async function createPage(title: string): Promise<Page> {
  return api<Page>("/admin/pages", { method: "POST", body: { title } });
}

export async function getPage(id: string): Promise<PageWithBlocks> {
  return api<PageWithBlocks>(`/admin/pages/${id}`);
}

type PagePatch = Partial<{
  title: string;
  slug: string;
  title_style: Page["title_style"];
  background_color: string;
  theme_override: string | null;
}>;

export async function patchPage(id: string, patch: PagePatch): Promise<Page> {
  return api<Page>(`/admin/pages/${id}`, { method: "PATCH", body: patch });
}

export async function deletePage(id: string): Promise<void> {
  await api(`/admin/pages/${id}`, { method: "DELETE" });
}

export async function publishPage(id: string): Promise<Page> {
  return api<Page>(`/admin/pages/${id}/publish`, { method: "POST" });
}

export async function unpublishPage(id: string): Promise<Page> {
  return api<Page>(`/admin/pages/${id}/unpublish`, { method: "POST" });
}

export type BlockDraft = {
  type: "text" | "image" | "video" | "audio" | "wyr";
  payload: Record<string, unknown>;
  media_id: string | null;
};

export async function saveBlocks(pageId: string, blocks: BlockDraft[]) {
  return api(`/admin/pages/${pageId}/blocks`, { method: "PUT", body: blocks });
}
