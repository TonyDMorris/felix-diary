"use client";

import { ImageBlock } from "@/components/blocks/ImageBlock";
import type { WyrPayload } from "@/components/blocks/types";

type Props = {
  payload: WyrPayload;
  onChange: (next: WyrPayload) => void;
};

export function WhyrBlock({ payload, onChange }: Props) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
      <Side
        label="Option A"
        text={payload.option_a_text}
        mediaId={payload.option_a_media_id}
        onTextChange={(v) => onChange({ ...payload, option_a_text: v })}
        onMediaChange={(id) => onChange({ ...payload, option_a_media_id: id })}
      />
      <Side
        label="Option B"
        text={payload.option_b_text}
        mediaId={payload.option_b_media_id}
        onTextChange={(v) => onChange({ ...payload, option_b_text: v })}
        onMediaChange={(id) => onChange({ ...payload, option_b_media_id: id })}
      />
    </div>
  );
}

function Side({
  label,
  text,
  mediaId,
  onTextChange,
  onMediaChange,
}: {
  label: string;
  text: string;
  mediaId: string | null;
  onTextChange: (v: string) => void;
  onMediaChange: (id: string | null) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <small style={{ opacity: 0.7, textTransform: "uppercase" }}>{label}</small>
      <input
        placeholder="Would you rather…"
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        style={{ minHeight: 48, padding: "0 12px", border: "3px solid var(--ink)", borderRadius: 12 }}
      />
      <ImageBlock
        mediaId={mediaId}
        caption=""
        onChange={({ mediaId: nextId }) => onMediaChange(nextId)}
      />
    </div>
  );
}
