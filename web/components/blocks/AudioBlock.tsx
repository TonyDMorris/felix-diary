"use client";

import { useEffect, useState } from "react";
import { uploadBlob, getMediaUrl } from "@/lib/upload";
import { MicCapture } from "@/components/capture/MicCapture";

type Props = {
  mediaId: string | null;
  caption: string;
  onChange: (next: { mediaId: string | null; caption: string }) => void;
};

export function AudioBlock({ mediaId, caption, onChange }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [showMic, setShowMic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!mediaId) {
      setUrl(null);
      return;
    }
    getMediaUrl(mediaId).then((r) => setUrl(r.url)).catch(() => setUrl(null));
  }, [mediaId]);

  async function handleBlob(blob: Blob, filename: string) {
    setShowMic(false);
    setBusy(true);
    setProgress(0);
    try {
      const m = await uploadBlob(blob, filename, (l, t) => setProgress(Math.round((l / t) * 100)));
      onChange({ mediaId: m.id, caption });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  if (showMic) {
    return (
      <MicCapture
        onCapture={(blob, name) => handleBlob(blob, name)}
        onCancel={() => setShowMic(false)}
      />
    );
  }

  return (
    <div>
      {!mediaId && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <label className="btn btn-primary" style={{ cursor: "pointer" }}>
            Upload sound
            <input
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleBlob(f, f.name);
              }}
            />
          </label>
          <button className="btn" onClick={() => setShowMic(true)}>Record sound</button>
          {busy && <span>{progress != null ? `Uploading… ${progress}%` : "Uploading…"}</span>}
        </div>
      )}
      {mediaId && url && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <audio controls src={url} style={{ width: "100%" }} />
          <input
            placeholder="Add a caption"
            value={caption}
            onChange={(e) => onChange({ mediaId, caption: e.target.value })}
            style={{ minHeight: 48, padding: "0 12px", border: "3px solid var(--ink)", borderRadius: 12 }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => onChange({ mediaId: null, caption: "" })}>Replace</button>
          </div>
        </div>
      )}
    </div>
  );
}
