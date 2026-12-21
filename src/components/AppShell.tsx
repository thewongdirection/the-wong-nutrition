"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { loadSettings } from "@/lib/client/stores";
import { applyTheme } from "@/lib/client/theme";

const TABS = [
  { href: "/", label: "Today", icon: "M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" },
  { href: "/log", label: "Photo", icon: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" },
  { href: "/scan", label: "Scan", icon: "M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" },
  { href: "/settings", label: "Settings", icon: "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M16 5v4M10 10v4M18 15v4" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    applyTheme(loadSettings().theme);
  }, []);

  return (
    <div className="shell">
      <main className="content">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="tab"
            aria-current={pathname === tab.href ? "page" : undefined}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={tab.icon} />
            </svg>
            <span>{tab.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
