"use client";

import { useEffect, useState } from "react";
import { uploadBlob, getMediaUrl } from "@/lib/upload";
import { WebcamCapture } from "@/components/capture/WebcamCapture";
import { VideoEditorModal } from "@/components/media-editors/VideoEditorModal";

type Props = {
  mediaId: string | null;
  caption: string;
  onChange: (next: { mediaId: string | null; caption: string }) => void;
};

export function VideoBlock({ mediaId, caption, onChange }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [showTrim, setShowTrim] = useState(false);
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
    setShowCamera(false);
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

  if (showCamera) {
    return (
      <WebcamCapture
        mode="video"
        onCapture={(blob, name) => handleBlob(blob, name)}
        onCancel={() => setShowCamera(false)}
      />
    );
  }

  return (
    <div>
      {!mediaId && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <label className="btn btn-primary" style={{ cursor: "pointer" }}>
            Upload video
            <input
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleBlob(f, f.name);
              }}
            />
          </label>
          <button className="btn" onClick={() => setShowCamera(true)}>Record video</button>
          {busy && <span>{progress != null ? `Uploading… ${progress}%` : "Uploading…"}</span>}
        </div>
      )}
      {mediaId && url && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <video controls src={url} crossOrigin="anonymous" style={{ maxWidth: "100%", borderRadius: 12, border: "3px solid var(--ink)" }} />
          <input
            placeholder="Add a caption"
            value={caption}
            onChange={(e) => onChange({ mediaId, caption: e.target.value })}
            style={{ minHeight: 48, padding: "0 12px", border: "3px solid var(--ink)", borderRadius: 12 }}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn" onClick={() => setShowTrim(true)}>Trim</button>
            <button className="btn btn-ghost" onClick={() => onChange({ mediaId: null, caption: "" })}>Replace</button>
          </div>
        </div>
      )}
      {showTrim && mediaId && (
        <VideoEditorModal
          mediaId={mediaId}
          onClose={() => setShowTrim(false)}
          onReplaced={(newId) => onChange({ mediaId: newId, caption })}
        />
      )}
    </div>
  );
}
