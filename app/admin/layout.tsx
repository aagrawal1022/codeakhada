import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminSkeleton } from "@/components/ui/skeleton";
import { PendingLink } from "@/components/ui/pending-link";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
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
        <PendingLink href="/admin" className="inline-flex items-center gap-1.5 text-fg-muted hover:text-fg">
          Days
        </PendingLink>
        <span className="text-fg-faint">/</span>
        <PendingLink href="/admin/questions" className="inline-flex items-center gap-1.5 text-fg-muted hover:text-fg">
          Questions
        </PendingLink>
        <span className="text-fg-faint">/</span>
        <PendingLink href="/admin/questions/new" className="inline-flex items-center gap-1.5 text-fg-muted hover:text-fg">
          New question
        </PendingLink>
        <span className="text-fg-faint">/</span>
        <PendingLink href="/admin/doubts" className="inline-flex items-center gap-1.5 text-fg-muted hover:text-fg">
          Doubts
        </PendingLink>
      </nav>
      {children}
    </div>
  );
}
