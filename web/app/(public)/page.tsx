import type { PageWithBlocks, PublicSettings } from "@/lib/types";
import { resolveTheme } from "@/components/themes";
import { SiteNav } from "@/components/themes/SiteNav";

const apiBase = process.env.API_INTERNAL_URL ?? "http://localhost:58080";

async function getLatest(): Promise<PageWithBlocks | null> {
  const res = await fetch(`${apiBase}/api/v1/public/latest`, { cache: "no-store" });
  if (!res.ok) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return (JSON.parse(text) as PageWithBlocks | null) ?? null;
  } catch {
    return null;
  }
}

async function getSettings(): Promise<PublicSettings> {
  const res = await fetch(`${apiBase}/api/v1/public/settings`, { cache: "no-store" });
  const text = await res.text();
  return text ? (JSON.parse(text) as PublicSettings) : { theme: "storybook", site_title: "My Diary" };
}

export default async function PublicHome() {
  const [page, settings] = await Promise.all([getLatest(), getSettings()]);

  if (!page) {
    return (
      <>
        <SiteNav siteTitle={settings.site_title} prevSlug={null} nextSlug={null} />
        <main style={{ maxWidth: 720, margin: "60px auto", padding: "0 20px" }}>
          <div className="card">
            <h1 style={{ fontFamily: "var(--font-display), sans-serif", marginTop: 4 }}>Coming soon</h1>
            <p>No published pages yet. Check back later!</p>
          </div>
        </main>
      </>
    );
  }

  const theme = resolveTheme(page.theme_override ?? settings.theme);
  const Renderer = theme.Renderer;
  return (
    <>
      <SiteNav siteTitle={settings.site_title} prevSlug={page.prev_slug} nextSlug={page.next_slug} />
      <Renderer page={page} blocks={page.blocks} />
    </>
  );
}
