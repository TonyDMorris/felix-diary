"use client";

import { useEffect, useState } from "react";

type Counts = { a: number; b: number };

type Props = {
  blockId: string;
  optionA: string;
  optionB: string;
  // Resolved media URLs (already pointing at the storage domain when
  // S3_PUBLIC_BASE_URL is set). Null when the option has no image.
  mediaA: string | null;
  mediaB: string | null;
  initialCounts: Counts;
};

const storageKey = (id: string) => `wyr-voted-${id}`;

export function WhyrPoll({ blockId, optionA, optionB, mediaA, mediaB, initialCounts }: Props) {
  const [counts, setCounts] = useState<Counts>(initialCounts);
  const [voted, setVoted] = useState<"a" | "b" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const prior = typeof window !== "undefined" ? window.localStorage.getItem(storageKey(blockId)) : null;
    if (prior === "a" || prior === "b") setVoted(prior);
  }, [blockId]);

  async function vote(choice: "a" | "b") {
    if (voted || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/public/blocks/${blockId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      if (!res.ok) return;
      const next = (await res.json()) as Counts;
      setCounts(next);
      setVoted(choice);
      window.localStorage.setItem(storageKey(blockId), choice);
    } finally {
      setBusy(false);
    }
  }

  const total = counts.a + counts.b;
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontFamily: "var(--font-display), sans-serif", fontSize: "1.4rem", textAlign: "center" }}>
        Would you rather…
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Side
          label={optionA}
          mediaUrl={mediaA}
          count={counts.a}
          percent={pct(counts.a)}
          revealed={voted !== null}
          chosen={voted === "a"}
          disabled={voted !== null || busy}
          onPick={() => vote("a")}
        />
        <Side
          label={optionB}
          mediaUrl={mediaB}
          count={counts.b}
          percent={pct(counts.b)}
          revealed={voted !== null}
          chosen={voted === "b"}
          disabled={voted !== null || busy}
          onPick={() => vote("b")}
        />
      </div>
      {voted && (
        <small style={{ textAlign: "center", opacity: 0.7 }}>
          {total} {total === 1 ? "vote" : "votes"} — thanks for picking!
        </small>
      )}
    </div>
  );
}

function Side({
  label,
  mediaUrl,
  count,
  percent,
  revealed,
  chosen,
  disabled,
  onPick,
}: {
  label: string;
  mediaUrl: string | null;
  count: number;
  percent: number;
  revealed: boolean;
  chosen: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        padding: 12,
        background: "var(--paper)",
        border: chosen ? "4px solid var(--accent)" : "3px solid var(--ink)",
        borderRadius: 16,
        cursor: disabled ? "default" : "pointer",
        textAlign: "left",
        font: "inherit",
        overflow: "hidden",
      }}
    >
      {mediaUrl && (
        <img
          src={mediaUrl}
          alt=""
          style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover", borderRadius: 12 }}
        />
      )}
      <div style={{ fontWeight: 600 }}>{label || "(blank)"}</div>
      {revealed && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ height: 10, background: "var(--bg)", borderRadius: 6, overflow: "hidden", border: "2px solid var(--ink)" }}>
            <div
              style={{
                width: `${percent}%`,
                height: "100%",
                background: chosen ? "var(--accent)" : "var(--accent-2)",
                transition: "width 240ms ease",
              }}
            />
          </div>
          <small style={{ opacity: 0.8 }}>{percent}% · {count} {count === 1 ? "vote" : "votes"}</small>
        </div>
      )}
    </button>
  );
}
