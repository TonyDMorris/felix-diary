import Link from "next/link";

type Props = {
  siteTitle: string;
  prevSlug: string | null;
  nextSlug: string | null;
};

export function SiteNav({ siteTitle, prevSlug, nextSlug }: Props) {
  return (
    <nav
      style={{
        position: "sticky",
        top: 0,
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "12px 20px",
        background: "var(--paper)",
        borderBottom: "3px solid var(--ink)",
        boxShadow: "0 4px 0 #1f2a4422",
      }}
    >
      <Link
        href="/"
        style={{
          fontFamily: "var(--font-display), sans-serif",
          fontSize: "1.4rem",
          color: "var(--ink)",
          textDecoration: "none",
        }}
      >
        {siteTitle}
      </Link>
      <div style={{ display: "flex", gap: 8 }}>
        <NavButton href={prevSlug ? `/p/${prevSlug}` : null} label="← Back" />
        <NavButton href={nextSlug ? `/p/${nextSlug}` : null} label="Next →" />
      </div>
    </nav>
  );
}

function NavButton({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return (
      <span className="btn btn-ghost" aria-disabled="true" style={{ opacity: 0.4, cursor: "not-allowed" }}>
        {label}
      </span>
    );
  }
  return (
    <Link href={href} className="btn">
      {label}
    </Link>
  );
}
