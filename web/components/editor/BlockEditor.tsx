"use client";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";

import { TextBlock } from "@/components/blocks/TextBlock";
import { ImageBlock } from "@/components/blocks/ImageBlock";
import { VideoBlock } from "@/components/blocks/VideoBlock";
import { AudioBlock } from "@/components/blocks/AudioBlock";
import { WhyrBlock } from "@/components/blocks/WhyrBlock";
import type { EditorBlock, BlockKind, WyrPayload } from "@/components/blocks/types";

type Props = {
  blocks: EditorBlock[];
  onChange: (next: EditorBlock[]) => void;
};

export function BlockEditor({ blocks, onChange }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function update(idx: number, b: EditorBlock) {
    const next = [...blocks];
    next[idx] = b;
    onChange(next);
  }

  function remove(idx: number) {
    if (!window.confirm("Throw this block away?")) return;
    onChange(blocks.filter((_, i) => i !== idx));
  }

  function add(kind: BlockKind) {
    let empty: EditorBlock;
    if (kind === "text") {
      empty = { localId: crypto.randomUUID(), type: "text", payload: { html: "" }, media_id: null };
    } else if (kind === "wyr") {
      empty = {
        localId: crypto.randomUUID(),
        type: "wyr",
        payload: { option_a_text: "", option_b_text: "", option_a_media_id: null, option_b_media_id: null },
        media_id: null,
      };
    } else {
      empty = { localId: crypto.randomUUID(), type: kind, payload: { caption: "" }, media_id: null };
    }
    onChange([...blocks, empty]);
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = blocks.findIndex((b) => b.localId === active.id);
    const newIdx = blocks.findIndex((b) => b.localId === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    onChange(arrayMove(blocks, oldIdx, newIdx));
  }

  return (
    <div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={blocks.map((b) => b.localId)} strategy={verticalListSortingStrategy}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {blocks.map((b, idx) => (
              <SortableRow key={b.localId} block={b} onRemove={() => remove(idx)}>
                <BlockBody block={b} onChange={(next) => update(idx, next)} />
              </SortableRow>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 24, justifyContent: "center" }}>
        <button className="btn btn-primary" onClick={() => add("text")}>+ Words</button>
        <button className="btn" onClick={() => add("image")}>+ Picture</button>
        <button className="btn" onClick={() => add("video")}>+ Video</button>
        <button className="btn" onClick={() => add("audio")}>+ Sound</button>
        <button className="btn" onClick={() => add("wyr")}>+ Would you rather</button>
      </div>
    </div>
  );
}

function SortableRow({
  block,
  onRemove,
  children,
}: {
  block: EditorBlock;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.localId,
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
        display: "flex",
        gap: 12,
        alignItems: "stretch",
      }}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="btn btn-ghost"
        title="Drag to reorder"
        style={{ minHeight: 48, minWidth: 48, padding: 0, cursor: "grab", touchAction: "none" }}
        aria-label="Reorder block"
      >
        ⋮⋮
      </button>
      <div className="card" style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <small style={{ opacity: 0.7, textTransform: "uppercase" }}>{block.type}</small>
          <button className="btn btn-ghost" onClick={onRemove} style={{ minHeight: 36 }}>
            Throw away
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function BlockBody({
  block,
  onChange,
}: {
  block: EditorBlock;
  onChange: (b: EditorBlock) => void;
}) {
  switch (block.type) {
    case "text":
      return (
        <TextBlock
          html={(block.payload.html as string) ?? ""}
          onChange={(html) => onChange({ ...block, payload: { ...block.payload, html } })}
        />
      );
    case "image":
      return (
        <ImageBlock
          mediaId={block.media_id}
          caption={(block.payload.caption as string) ?? ""}
          onChange={({ mediaId, caption }) =>
            onChange({ ...block, media_id: mediaId, payload: { ...block.payload, caption } })
          }
        />
      );
    case "video":
      return (
        <VideoBlock
          mediaId={block.media_id}
          caption={(block.payload.caption as string) ?? ""}
          onChange={({ mediaId, caption }) =>
            onChange({ ...block, media_id: mediaId, payload: { ...block.payload, caption } })
          }
        />
      );
    case "audio":
      return (
        <AudioBlock
          mediaId={block.media_id}
          caption={(block.payload.caption as string) ?? ""}
          onChange={({ mediaId, caption }) =>
            onChange({ ...block, media_id: mediaId, payload: { ...block.payload, caption } })
          }
        />
      );
    case "wyr":
      return (
        <WhyrBlock
          payload={block.payload as WyrPayload}
          onChange={(next) => onChange({ ...block, payload: next })}
        />
      );
  }
}
