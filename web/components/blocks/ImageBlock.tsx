"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { uploadBlob, getMediaUrl } from "@/lib/upload";
import { WebcamCapture } from "@/components/capture/WebcamCapture";

const ImageEditorModal = dynamic(
  () => import("@/components/media-editors/ImageEditorModal").then((m) => m.ImageEditorModal),
  { ssr: false },
);

type Props = {
  mediaId: string | null;
  caption: string;
  onChange: (next: { mediaId: string | null; caption: string }) => void;
};

export function ImageBlock({ mediaId, caption, onChange }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showSilly, setShowSilly] = useState(false);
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
      const m = await uploadBlob(blob, filename, (loaded, total) => {
        setProgress(Math.round((loaded / total) * 100));
      });
      onChange({ mediaId: m.id, caption });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  if (showCamera) {
    return (
      <WebcamCapture
        mode="photo"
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
            Upload picture
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleBlob(f, f.name);
              }}
            />
          </label>
          <button className="btn" onClick={() => setShowCamera(true)}>Snap with camera</button>
          {busy && <span>{progress != null ? `Uploading… ${progress}%` : "Uploading…"}</span>}
        </div>
      )}
      {mediaId && url && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <img src={url} alt={caption} crossOrigin="anonymous" style={{ maxWidth: "100%", borderRadius: 12, border: "3px solid var(--ink)" }} />
          <input
            placeholder="Add a caption"
            value={caption}
            onChange={(e) => onChange({ mediaId, caption: e.target.value })}
            style={{ minHeight: 48, padding: "0 12px", border: "3px solid var(--ink)", borderRadius: 12 }}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn" onClick={() => setShowSilly(true)}>Make it silly</button>
            <button className="btn btn-ghost" onClick={() => onChange({ mediaId: null, caption: "" })}>Replace</button>
          </div>
        </div>
      )}
      {showSilly && mediaId && (
        <ImageEditorModal
          mediaId={mediaId}
          onClose={() => setShowSilly(false)}
          onReplaced={(newId) => onChange({ mediaId: newId, caption })}
        />
      )}
    </div>
  );
}
