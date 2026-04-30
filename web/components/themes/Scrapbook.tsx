import type { ThemeProps } from "./types";
import { PublicBlock } from "./blockRenderers";

const tape = (rotate: number, color: string) => ({
  position: "absolute" as const,
  width: 90,
  height: 22,
  background: color,
  opacity: 0.85,
  transform: `rotate(${rotate}deg)`,
  borderRadius: 2,
  boxShadow: "0 2px 4px #00000022",
});

export function Scrapbook({ page, blocks }: ThemeProps) {
  const ts = page.title_style ?? {};
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "40px 20px",
        background: `repeating-linear-gradient(45deg, #d6b67a 0 4px, #cfae6e 4px 8px), ${page.background_color}`,
      }}
    >
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <h1
          className={ts.wobble ? "wobble" : undefined}
          style={{
            fontFamily: "var(--font-display), cursive",
            color: ts.color ?? "var(--ink)",
            fontSize: ts.size ? `${ts.size}px` : "2.4rem",
            margin: "8px 0 24px",
            transform: "rotate(-1.5deg)",
          }}
        >
          {page.title || "(untitled)"}
        </h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          {blocks.map((b, i) => (
            <div
              key={b.id}
              style={{
                position: "relative",
                background: "var(--paper)",
                padding: 20,
                border: "1px solid #1f2a4422",
                boxShadow: "0 8px 18px #00000022",
                transform: `rotate(${(i % 2 === 0 ? -1 : 1) * 0.8}deg)`,
              }}
            >
              <span style={{ ...tape(-12, "#7ec8e3"), top: -10, left: 18 }} />
              <span style={{ ...tape(8, "#ffd166"), top: -10, right: 24 }} />
              <PublicBlock block={b} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
