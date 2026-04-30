import type { ThemeProps } from "./types";
import { PublicBlock } from "./blockRenderers";

export function Storybook({ page, blocks }: ThemeProps) {
  const ts = page.title_style ?? {};
  return (
    <main style={{ minHeight: "100vh", padding: "40px 20px", background: page.background_color }}>
      <div
        style={{
          maxWidth: 760,
          margin: "0 auto",
          background: "var(--paper)",
          border: "3px solid var(--ink)",
          borderRadius: 22,
          padding: "40px 36px",
          boxShadow: "0 14px 0 #1f2a4422",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: 12, right: 16, opacity: 0.6 }}>★</div>
        <div style={{ position: "absolute", top: 12, left: 16, opacity: 0.6 }}>★</div>
        <h1
          className={ts.wobble ? "wobble" : undefined}
          style={{
            fontFamily: "var(--font-display), sans-serif",
            color: ts.color ?? "var(--ink)",
            fontSize: ts.size ? `${ts.size}px` : "2.4rem",
            margin: "8px 0 24px",
          }}
        >
          {page.title || "(untitled)"}
        </h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {blocks.map((b) => (
            <PublicBlock key={b.id} block={b} />
          ))}
        </div>
      </div>
    </main>
  );
}
