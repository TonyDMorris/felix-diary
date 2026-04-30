import type { ThemeProps } from "./types";
import { PublicBlock } from "./blockRenderers";

const halftone =
  "radial-gradient(circle, #ffffff66 1px, transparent 1.5px)";

export function ComicBook({ page, blocks }: ThemeProps) {
  const ts = page.title_style ?? {};
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "40px 20px",
        background: `${halftone} 0 0/12px 12px, ${page.background_color}`,
      }}
    >
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <h1
          className={ts.wobble ? "wobble" : undefined}
          style={{
            fontFamily: "var(--font-display), sans-serif",
            textTransform: "uppercase",
            fontWeight: 700,
            color: ts.color ?? "#fff",
            background: "var(--ink)",
            display: "inline-block",
            padding: "6px 18px",
            border: "3px solid var(--ink)",
            borderRadius: 8,
            transform: "rotate(-1deg)",
            fontSize: ts.size ? `${ts.size}px` : "2.6rem",
            margin: "8px 0 24px",
            letterSpacing: 1,
          }}
        >
          {page.title || "(untitled)"}
        </h1>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 20,
          }}
        >
          {blocks.map((b, i) => (
            <div
              key={b.id}
              style={{
                background: "var(--paper)",
                border: "4px solid var(--ink)",
                borderRadius: 8,
                padding: 16,
                boxShadow: "6px 6px 0 var(--ink)",
                transform: `rotate(${(i % 2 === 0 ? -1 : 1) * 0.6}deg)`,
                width: "100%",
                maxWidth: 900,
              }}
            >
              <PublicBlock block={b} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
