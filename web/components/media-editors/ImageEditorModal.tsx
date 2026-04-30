"use client";

import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Image as KImage, Text as KText, Line } from "react-konva";
import type Konva from "konva";
import { getMediaUrl, uploadBlob } from "@/lib/upload";

const STICKERS = ["⭐", "🌟", "🦄", "🐱", "🐶", "🦖", "🌈", "⚽", "🍕", "🎂", "❤️", "🎈", "🚀", "🎉", "🤖", "👾"];
const COLORS = ["#1f2a44", "#ff6f59", "#2ec4b6", "#ffd166", "#7e57c2", "#ec407a", "#ffffff", "#000000"];

type StickerItem = { id: string; type: "sticker"; x: number; y: number; emoji: string; fontSize: number };
type TextItem = { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string };
type StrokeItem = { id: string; type: "stroke"; points: number[]; stroke: string; strokeWidth: number };
type Item = StickerItem | TextItem | StrokeItem;

type Props = {
  mediaId: string;
  onClose: () => void;
  onReplaced: (newId: string) => void;
};

export function ImageEditorModal({ mediaId, onClose, onReplaced }: Props) {
  const stageRef = useRef<Konva.Stage>(null);
  const drawingRef = useRef<string | null>(null);

  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<"move" | "draw">("move");
  const [drawColor, setDrawColor] = useState(COLORS[1]);
  const [brush, setBrush] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMediaUrl(mediaId).then((r) => setSrc(r.url)).catch(() => setError("Could not load picture"));
  }, [mediaId]);

  useEffect(() => {
    if (!src) return;
    const i = new window.Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setError("Could not load picture");
    i.src = src;
  }, [src]);

  const maxW = 720;
  const stageW = img ? Math.min(maxW, img.naturalWidth || img.width) : 600;
  const ratio = img && img.width > 0 ? stageW / (img.naturalWidth || img.width) : 1;
  const stageH = img ? (img.naturalHeight || img.height) * ratio : 400;

  function addSticker(emoji: string) {
    setItems((arr) => [
      ...arr,
      { id: crypto.randomUUID(), type: "sticker", emoji, x: stageW / 2 - 40, y: stageH / 2 - 40, fontSize: 80 },
    ]);
    setMode("move");
  }

  function addText() {
    const text = window.prompt("What should it say?");
    if (!text) return;
    setItems((arr) => [
      ...arr,
      { id: crypto.randomUUID(), type: "text", text, x: stageW / 2 - 40, y: stageH / 2, fontSize: 40, fill: drawColor },
    ]);
    setMode("move");
  }

  function undo() {
    setItems((arr) => arr.slice(0, -1));
  }

  function clearAll() {
    if (!window.confirm("Clear everything you added?")) return;
    setItems([]);
  }

  function startDraw(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (mode !== "draw") return;
    const stage = e.target.getStage();
    if (!stage) return;
    const p = stage.getPointerPosition();
    if (!p) return;
    const id = crypto.randomUUID();
    drawingRef.current = id;
    setItems((arr) => [
      ...arr,
      { id, type: "stroke", points: [p.x, p.y], stroke: drawColor, strokeWidth: brush },
    ]);
  }

  function continueDraw(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (mode !== "draw" || !drawingRef.current) return;
    const stage = e.target.getStage();
    if (!stage) return;
    const p = stage.getPointerPosition();
    if (!p) return;
    setItems((arr) =>
      arr.map((it) =>
        it.id === drawingRef.current && it.type === "stroke"
          ? { ...it, points: [...it.points, p.x, p.y] }
          : it,
      ),
    );
  }

  function endDraw() {
    drawingRef.current = null;
  }

  function moveItem(id: string, x: number, y: number) {
    setItems((arr) =>
      arr.map((it) =>
        it.id === id && it.type !== "stroke" ? { ...it, x, y } : it,
      ),
    );
  }

  async function save() {
    const stage = stageRef.current;
    if (!stage) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = stage.toCanvas({ pixelRatio: 1 / ratio });
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/png"));
      if (!blob) throw new Error("could not export image");
      const m = await uploadBlob(blob, `silly-${Date.now()}.png`);
      onReplaced(m.id);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} title="Make it silly">
      {error && <p style={{ color: "var(--accent)" }}>{error}</p>}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button className="btn" onClick={() => setMode("move")} style={{ background: mode === "move" ? "var(--sun)" : undefined }}>Move</button>
        <button className="btn" onClick={() => setMode("draw")} style={{ background: mode === "draw" ? "var(--sun)" : undefined }}>Draw</button>
        <button className="btn" onClick={addText}>Add text</button>
        <button className="btn btn-ghost" onClick={undo} disabled={!items.length}>Undo</button>
        <button className="btn btn-ghost" onClick={clearAll}>Clear all</button>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <strong style={{ marginRight: 6 }}>Stickers:</strong>
        {STICKERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => addSticker(s)}
            style={{ fontSize: 28, padding: "2px 8px", background: "transparent", border: "2px solid transparent", borderRadius: 8, cursor: "pointer" }}
          >
            {s}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <strong>Colour:</strong>
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setDrawColor(c)}
            aria-label={`pick ${c}`}
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: c,
              border: drawColor === c ? "3px solid var(--ink)" : "1px solid #00000033",
              cursor: "pointer",
            }}
          />
        ))}
        <strong style={{ marginLeft: 12 }}>Brush:</strong>
        <input type="range" min={2} max={36} value={brush} onChange={(e) => setBrush(parseInt(e.target.value, 10))} />
      </div>

      {!img && !error && <p>Loading picture…</p>}

      {img && (
        <div
          style={{
            border: "3px solid var(--ink)",
            borderRadius: 12,
            overflow: "hidden",
            background: "var(--paper)",
            width: stageW,
            marginBottom: 12,
            cursor: mode === "draw" ? "crosshair" : "grab",
          }}
        >
          <Stage
            ref={stageRef}
            width={stageW}
            height={stageH}
            onMouseDown={startDraw}
            onMouseMove={continueDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={continueDraw}
            onTouchEnd={endDraw}
          >
            <Layer listening={false}>
              <KImage image={img} width={stageW} height={stageH} />
            </Layer>
            <Layer>
              {items.map((it) => {
                if (it.type === "stroke") {
                  return (
                    <Line
                      key={it.id}
                      points={it.points}
                      stroke={it.stroke}
                      strokeWidth={it.strokeWidth}
                      tension={0.3}
                      lineCap="round"
                      lineJoin="round"
                    />
                  );
                }
                if (it.type === "sticker") {
                  return (
                    <KText
                      key={it.id}
                      text={it.emoji}
                      x={it.x}
                      y={it.y}
                      fontSize={it.fontSize}
                      draggable={mode === "move"}
                      onDragEnd={(e) => moveItem(it.id, e.target.x(), e.target.y())}
                    />
                  );
                }
                return (
                  <KText
                    key={it.id}
                    text={it.text}
                    x={it.x}
                    y={it.y}
                    fontSize={it.fontSize}
                    fill={it.fill}
                    fontStyle="bold"
                    draggable={mode === "move"}
                    onDragEnd={(e) => moveItem(it.id, e.target.x(), e.target.y())}
                  />
                );
              })}
            </Layer>
          </Stage>
        </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-primary" onClick={save} disabled={busy || !img}>
          {busy ? "Saving…" : "Save it"}
        </button>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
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
        style={{ background: "var(--paper)", width: "min(820px, 100%)", maxHeight: "92vh", overflow: "auto" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontFamily: "var(--font-display), sans-serif", margin: 0 }}>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}
