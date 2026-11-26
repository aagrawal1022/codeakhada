import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/session";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-card bg-surface" aria-hidden />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin("/admin");
  return (
    <div>
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-accent">
          Admin
        </span>
        <Link href="/admin" className="text-fg-muted hover:text-fg">
          Days
        </Link>
        <span className="text-fg-faint">/</span>
        <Link href="/admin/questions" className="text-fg-muted hover:text-fg">
          Questions
        </Link>
        <span className="text-fg-faint">/</span>
        <Link href="/admin/questions/new" className="text-fg-muted hover:text-fg">
          New question
        </Link>
      </nav>
      {children}
    </div>
  );
}
