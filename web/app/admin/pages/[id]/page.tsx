"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getPage, patchPage, publishPage, saveBlocks, unpublishPage } from "@/lib/pages";
import type { PageWithBlocks, TitleStyle } from "@/lib/types";
import { BlockEditor } from "@/components/editor/BlockEditor";
import type { EditorBlock } from "@/components/blocks/types";
import { THEMES } from "@/components/themes";

export default function PageEditor() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [page, setPage] = useState<PageWithBlocks | null>(null);
  const [blocks, setBlocks] = useState<EditorBlock[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPage(params.id)
      .then((p) => {
        setPage(p);
        setBlocks(
          p.blocks.map((b) => ({
            localId: b.id,
            type: b.type,
            payload: b.payload as Record<string, unknown>,
            media_id: b.media_id,
          })),
        );
      })
      .catch(() => router.replace("/admin"));
  }, [params.id, router]);

  const savePage = useCallback(
    async (patch: Partial<{ title: string; slug: string; background_color: string; title_style: TitleStyle; theme_override: string | null }>) => {
      if (!page) return;
      const updated = await patchPage(page.id, patch);
      setPage({ ...page, ...updated });
      setSavedAt(Date.now());
    },
    [page],
  );

  function setTitleStyle(next: TitleStyle) {
    if (!page) return;
    setPage({ ...page, title_style: next });
    savePage({ title_style: next });
  }

  async function onSaveBlocks() {
    if (!page) return;
    setBusy(true);
    try {
      const saved = await saveBlocks(
        page.id,
        blocks.map((b) => ({ id: b.localId, type: b.type, payload: b.payload, media_id: b.media_id })),
      );
      setBlocks(
        saved.map((b) => ({
          localId: b.id,
          type: b.type,
          payload: b.payload as Record<string, unknown>,
          media_id: b.media_id,
        })),
      );
      setSavedAt(Date.now());
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish() {
    if (!page) return;
    const updated = page.published_at ? await unpublishPage(page.id) : await publishPage(page.id);
    setPage({ ...page, ...updated });
  }

  if (!page) return <p>Loading…</p>;

  return (
    <div style={{ maxWidth: 840 }}>
      <a href="/admin" style={{ display: "inline-block", marginBottom: 12 }}>← All pages</a>

      <div className="card" style={{ marginBottom: 16, background: page.background_color }}>
        <div className="field">
          <label>Title</label>
          <input
            value={page.title}
            onChange={(e) => setPage({ ...page, title: e.target.value })}
            onBlur={(e) => savePage({ title: e.target.value })}
          />
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label>Background colour</label>
            <input
              type="color"
              value={page.background_color}
              onChange={(e) => setPage({ ...page, background_color: e.target.value })}
              onBlur={(e) => savePage({ background_color: e.target.value })}
              style={{ width: 80, height: 48, padding: 0, border: "3px solid var(--ink)" }}
            />
          </div>
          <div className="field" style={{ flex: 2, minWidth: 220 }}>
            <label>Slug</label>
            <input
              value={page.slug}
              onChange={(e) => setPage({ ...page, slug: e.target.value })}
              onBlur={(e) => savePage({ slug: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label>Title colour</label>
            <input
              type="color"
              value={page.title_style?.color ?? "#1f2a44"}
              onChange={(e) => setPage({ ...page, title_style: { ...page.title_style, color: e.target.value } })}
              onBlur={(e) => setTitleStyle({ ...page.title_style, color: e.target.value })}
              style={{ width: 80, height: 48, padding: 0, border: "3px solid var(--ink)" }}
            />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label>Wobbly title</label>
            <button
              type="button"
              className="btn"
              onClick={() => setTitleStyle({ ...page.title_style, wobble: !page.title_style?.wobble })}
              style={{ background: page.title_style?.wobble ? "var(--sun)" : undefined }}
            >
              {page.title_style?.wobble ? "Wobble: ON" : "Wobble: off"}
            </button>
          </div>
          <div className="field" style={{ flex: 2, minWidth: 220 }}>
            <label>Theme for this page (optional)</label>
            <select
              value={page.theme_override ?? ""}
              onChange={(e) => savePage({ theme_override: e.target.value || null })}
              style={{ minHeight: 48, padding: "0 12px", border: "3px solid var(--ink)", borderRadius: 12 }}
            >
              <option value="">Use site theme</option>
              {Object.values(THEMES).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <BlockEditor blocks={blocks} onChange={setBlocks} />

      <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 24, position: "sticky", bottom: 12 }}>
        <button className="btn btn-primary" onClick={onSaveBlocks} disabled={busy}>
          {busy ? "Saving…" : "Save blocks"}
        </button>
        <button className="btn" onClick={togglePublish}>
          {page.published_at ? "Unpublish" : "Publish"}
        </button>
        {savedAt && <small style={{ opacity: 0.7 }}>Saved!</small>}
      </div>
    </div>
  );
}
