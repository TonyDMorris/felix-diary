"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SiteSettings } from "@/lib/types";
import { THEMES } from "@/components/themes";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    api<SiteSettings>("/admin/settings/").then(setSettings);
  }, []);

  async function save(patch: Partial<Pick<SiteSettings, "theme" | "site_title">>) {
    if (!settings) return;
    setBusy(true);
    try {
      const updated = await api<SiteSettings>("/admin/settings/", { method: "PUT", body: patch });
      setSettings(updated);
      setSavedAt(Date.now());
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return <p>Loading…</p>;

  return (
    <div style={{ maxWidth: 760 }}>
      <h1 style={{ fontFamily: "var(--font-display), sans-serif", marginTop: 0 }}>Settings</h1>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="field">
          <label>Header title (shown at the top of every page)</label>
          <input
            value={settings.site_title}
            onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
            onBlur={(e) => save({ site_title: e.target.value })}
          />
        </div>
      </div>

      <h2 style={{ fontFamily: "var(--font-display), sans-serif" }}>Book theme</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        {Object.values(THEMES).map((t) => {
          const active = settings.theme === t.id;
          return (
            <button
              key={t.id}
              className="card"
              onClick={() => save({ theme: t.id })}
              disabled={busy}
              style={{
                cursor: "pointer",
                textAlign: "left",
                background: active ? "var(--sun)" : "var(--paper)",
                outline: active ? "4px solid var(--accent)" : undefined,
              }}
            >
              <h3 style={{ fontFamily: "var(--font-display), sans-serif", marginTop: 0 }}>{t.name}</h3>
              <p style={{ margin: 0 }}>{t.description}</p>
            </button>
          );
        })}
      </div>

      {savedAt && <small style={{ opacity: 0.7, display: "block", marginTop: 16 }}>Saved!</small>}
    </div>
  );
}
