import type { Block } from "@/lib/types";
import { WhyrPoll } from "./WhyrPoll";

export function PublicBlock({ block }: { block: Block }) {
  // Prefer the direct storage URL the backend resolved for us; fall back to
  // the API redirect endpoint when S3_PUBLIC_BASE_URL isn't configured (dev).
  const url = block.media_url ?? (block.media_id ? `/api/v1/public/media/${block.media_id}` : null);
  switch (block.type) {
    case "text":
      return (
        <div
          dangerouslySetInnerHTML={{ __html: (block.payload.html as string) ?? "" }}
        />
      );
    case "image":
      if (!url) return null;
      return (
        <figure style={{ margin: 0 }}>
          <img
            src={url}
            alt={(block.payload.alt as string) ?? ""}
            style={{ maxWidth: "100%", display: "block", borderRadius: 12, border: "3px solid var(--ink)" }}
          />
          {block.payload.caption ? <figcaption><small>{String(block.payload.caption)}</small></figcaption> : null}
        </figure>
      );
    case "video":
      if (!url) return null;
      return (
        <figure style={{ margin: 0 }}>
          <video controls src={url} style={{ maxWidth: "100%", display: "block", borderRadius: 12, border: "3px solid var(--ink)" }} />
          {block.payload.caption ? <figcaption><small>{String(block.payload.caption)}</small></figcaption> : null}
        </figure>
      );
    case "audio":
      if (!url) return null;
      return (
        <figure style={{ margin: 0 }}>
          <audio controls src={url} style={{ width: "100%" }} />
          {block.payload.caption ? <figcaption><small>{String(block.payload.caption)}</small></figcaption> : null}
        </figure>
      );
    case "wyr": {
      const mediaA =
        block.media_urls?.a ??
        (block.payload.option_a_media_id ? `/api/v1/public/media/${block.payload.option_a_media_id}` : null);
      const mediaB =
        block.media_urls?.b ??
        (block.payload.option_b_media_id ? `/api/v1/public/media/${block.payload.option_b_media_id}` : null);
      return (
        <WhyrPoll
          blockId={block.id}
          optionA={(block.payload.option_a_text as string) ?? ""}
          optionB={(block.payload.option_b_text as string) ?? ""}
          mediaA={mediaA}
          mediaB={mediaB}
          initialCounts={block.vote_counts ?? { a: 0, b: 0 }}
        />
      );
    }
  }
}
