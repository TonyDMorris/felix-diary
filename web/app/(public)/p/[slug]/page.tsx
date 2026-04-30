import { notFound } from "next/navigation";
import type { PageWithBlocks, PublicSettings } from "@/lib/types";
import { resolveTheme } from "@/components/themes";
import { SiteNav } from "@/components/themes/SiteNav";

const apiBase = process.env.API_INTERNAL_URL ?? "http://localhost:58080";

async function getPage(slug: string): Promise<PageWithBlocks | null> {
  const res = await fetch(`${apiBase}/api/v1/public/pages/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as PageWithBlocks;
  } catch {
    return null;
  }
}

async function getSettings(): Promise<PublicSettings> {
  const res = await fetch(`${apiBase}/api/v1/public/settings`, { cache: "no-store" });
  const text = await res.text();
  return text ? (JSON.parse(text) as PublicSettings) : { theme: "storybook", site_title: "My Diary" };
}

export default async function DiaryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [page, settings] = await Promise.all([getPage(slug), getSettings()]);
  if (!page) notFound();

  const theme = resolveTheme(page.theme_override ?? settings.theme);
  const Renderer = theme.Renderer;
  return (
    <>
      <SiteNav siteTitle={settings.site_title} prevSlug={page.prev_slug} nextSlug={page.next_slug} />
      <Renderer page={page} blocks={page.blocks} />
    </>
  );
}
