"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isAuthenticated, logout } from "@/lib/auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<"checking" | "authed" | "anon">("checking");

  useEffect(() => {
    let cancelled = false;
    isAuthenticated().then((ok) => {
      if (cancelled) return;
      if (ok) {
        setState("authed");
      } else {
        setState("anon");
        if (pathname !== "/admin/login") {
          router.replace("/admin/login");
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  if (state !== "authed") {
    return (
      <main style={{ maxWidth: 600, margin: "120px auto", textAlign: "center" }}>
        <p>Getting your sparkles ready…</p>
      </main>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <aside
        style={{
          width: 240,
          padding: 20,
          borderRight: "3px solid var(--ink)",
          background: "var(--paper)",
        }}
      >
        <h2 style={{ fontFamily: "var(--font-display)", marginTop: 0 }}>Diary admin</h2>
        <nav style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <a className="btn btn-ghost" href="/admin">Pages</a>
          <a className="btn btn-ghost" href="/admin/settings">Settings</a>
          <button
            className="btn btn-ghost"
            onClick={async () => {
              await logout();
              router.replace("/admin/login");
            }}
          >
            Sign out
          </button>
        </nav>
      </aside>
      <main style={{ flex: 1, padding: 32 }}>{children}</main>
    </div>
  );
}
