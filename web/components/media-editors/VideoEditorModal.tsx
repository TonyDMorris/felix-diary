"use client";

import { useEffect, useRef, useState } from "react";
import { getMediaUrl, uploadBlob } from "@/lib/upload";
import type { FFmpeg } from "@ffmpeg/ffmpeg";

type Props = {
  mediaId: string;
  onClose: () => void;
  onReplaced: (newMediaId: string) => void;
};

const CORE_BASE = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";

export function VideoEditorModal({ mediaId, onClose, onReplaced }: Props) {
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [stage, setStage] = useState<"idle" | "loading" | "trimming" | "uploading">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStage("loading");
    Promise.all([
      getMediaUrl(mediaId).then((r) => setSrc(r.url)),
      loadFfmpeg().then((ff) => (ffmpegRef.current = ff)),
    ])
      .then(() => setStage("idle"))
      .catch((e) => {
        setError(e?.message ?? "Could not load video editor");
        setStage("idle");
      });
  }, [mediaId]);

  function onLoadedMetadata() {
    const v = videoRef.current;
    if (!v) return;
    const d = isFinite(v.duration) ? v.duration : 0;
    setDuration(d);
    setStart(0);
    setEnd(d);
  }

  async function trim() {
    const ff = ffmpegRef.current;
    if (!ff || !src) return;
    setStage("trimming");
    setError(null);
    try {
      const { fetchFile } = await import("@ffmpeg/util");
      await ff.writeFile("input", await fetchFile(src));
      const ext = guessExt(src) || "mp4";
      const out = `out.${ext === "webm" ? "webm" : "mp4"}`;
      const args = ["-ss", String(start), "-to", String(end), "-i", "input", "-c", "copy", out];
      await ff.exec(args);
      const data = (await ff.readFile(out)) as Uint8Array;
      const mime = out.endsWith(".webm") ? "video/webm" : "video/mp4";
      const blob = new Blob([data.buffer as ArrayBuffer], { type: mime });
      setStage("uploading");
      const m = await uploadBlob(blob, `trimmed-${Date.now()}.${out.split(".").pop()}`);
      onReplaced(m.id);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Trim failed");
      setStage("idle");
    }
  }

  return (
    <Modal onClose={onClose} title="Trim video">
      {error && <p style={{ color: "var(--accent)" }}>{error}</p>}
      {!src ? (
        <p>Loading…</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <video
            ref={videoRef}
            src={src}
            crossOrigin="anonymous"
            onLoadedMetadata={onLoadedMetadata}
            controls
            style={{ width: "100%", maxHeight: "50vh", borderRadius: 12, border: "3px solid var(--ink)" }}
          />
          {duration > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label>Start: {start.toFixed(2)}s</label>
              <input type="range" min={0} max={duration} step={0.05} value={start} onChange={(e) => setStart(Math.min(parseFloat(e.target.value), end))} />
              <label>End: {end.toFixed(2)}s</label>
              <input type="range" min={0} max={duration} step={0.05} value={end} onChange={(e) => setEnd(Math.max(parseFloat(e.target.value), start))} />
              <small style={{ opacity: 0.7 }}>Length: {(end - start).toFixed(2)}s</small>
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-primary" onClick={trim} disabled={stage !== "idle" || !duration}>
              {stage === "idle" ? "Trim it!" : stage === "loading" ? "Loading editor…" : stage === "trimming" ? "Trimming…" : "Uploading…"}
            </button>
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

async function loadFfmpeg(): Promise<FFmpeg> {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  const { toBlobURL } = await import("@ffmpeg/util");
  const ff = new FFmpeg();
  await ff.load({
    coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, "application/wasm"),
  });
  return ff;
}

function guessExt(url: string): string {
  const m = url.match(/\.(\w+)(\?|$)/);
  return m ? m[1].toLowerCase() : "";
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{ background: "var(--paper)", width: "min(900px, 100%)", maxHeight: "90vh", overflow: "auto" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontFamily: "var(--font-display)", margin: 0 }}>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}
