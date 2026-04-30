"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createPage,
  deletePage,
  listPages,
  publishPage,
  unpublishPage,
} from "@/lib/pages";
import type { Page } from "@/lib/types";

export default function AdminDashboard() {
  const router = useRouter();
  const [pages, setPages] = useState<Page[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setPages(await listPages());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onCreate() {
    setBusy(true);
    try {
      const p = await createPage("New page");
      router.push(`/admin/pages/${p.id}`);
    } finally {
      setBusy(false);
    }
  }

  async function onTogglePublish(p: Page) {
    if (p.published_at) {
      await unpublishPage(p.id);
    } else {
      await publishPage(p.id);
    }
    await refresh();
  }

  async function onDelete(p: Page) {
    if (!window.confirm(`Throw away "${p.title || p.slug}"?`)) return;
    await deletePage(p.id);
    await refresh();
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <h1 style={{ fontFamily: "var(--font-display)", margin: 0 }}>Your pages</h1>
        <button className="btn btn-primary" onClick={onCreate} disabled={busy}>
          New page
        </button>
      </div>

      {pages === null && <p>Loading…</p>}
      {pages?.length === 0 && (
        <div className="card">
          <p>No pages yet. Click <strong>New page</strong> to start.</p>
        </div>
      )}

      <div style={{ display: "grid", gap: 16 }}>
        {pages?.map((p) => (
          <div key={p.id} className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div>
              <h2 style={{ margin: "0 0 4px 0", fontFamily: "var(--font-display)" }}>
                {p.title || "(untitled)"}
              </h2>
              <small style={{ opacity: 0.7 }}>
                {p.slug} · {p.published_at ? "Published" : "Draft"}
              </small>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <a className="btn" href={`/admin/pages/${p.id}`}>Edit</a>
              <button className="btn" onClick={() => onTogglePublish(p)}>
                {p.published_at ? "Unpublish" : "Publish"}
              </button>
              <button className="btn btn-ghost" onClick={() => onDelete(p)}>
                Throw away
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
