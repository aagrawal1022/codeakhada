import type { ReactNode } from "react";
import { cn } from "@/lib/utils/format";

/** Base shimmer block. Compose page skeletons from these so loading matches the final layout. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-surface", className)} />;
}

function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** Generic page: eyebrow, title, paragraph, one card. */
export function PageSkeleton() {
  return (
    <Loading className="mx-auto max-w-xl space-y-4">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-40 rounded-card" />
    </Loading>
  );
}

/** /play intro, runner or locked state share this centred column. */
export function PlaySkeleton() {
  return (
    <Loading className="mx-auto max-w-xl space-y-4">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <div className="divide-y divide-border rounded-card border border-border bg-surface">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between px-5 py-3">
            <Skeleton className="h-4 w-48 bg-surface-hover" />
            <Skeleton className="h-4 w-12 bg-surface-hover" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-13 w-44 rounded-xl" />
      </div>
    </Loading>
  );
}

/** /leaderboard/[date]: date nav and a table of rows. */
export function LeaderboardSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Loading className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <div className="space-y-2 text-center">
          <Skeleton className="mx-auto h-3 w-24" />
          <Skeleton className="h-8 w-40" />
        </div>
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="mt-6 space-y-2">
        <div className="flex gap-3 border-b border-border pb-2">
          <Skeleton className="h-3 w-6" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="ml-auto h-3 w-12" />
          <Skeleton className="h-3 w-12" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-1.5">
            <Skeleton className="h-4 w-6" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="ml-auto h-4 w-10" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** /u/[handle]: avatar row, three stat cards, history list. */
export function ProfileSkeleton() {
  return (
    <Loading className="mx-auto max-w-3xl">
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-card" />
        ))}
      </div>
      <Skeleton className="mt-8 h-3 w-20" />
      <div className="mt-3 space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    </Loading>
  );
}

/** Admin pages: breadcrumb chips and a list. */
export function AdminSkeleton() {
  return (
    <Loading className="space-y-6">
      <div className="flex gap-2">
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-20" />
      </div>
      <Skeleton className="h-8 w-56" />
      <div className="divide-y divide-border rounded-card border border-border bg-surface">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3">
            <Skeleton className="h-4 w-24 bg-surface-hover" />
            <Skeleton className="h-4 w-1/2 bg-surface-hover" />
            <Skeleton className="ml-auto h-5 w-16 bg-surface-hover" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** The home page's "today" card while it streams in. */
export function TodayCardSkeleton() {
  return (
    <Loading className="rounded-card border border-border bg-surface p-6">
      <div className="flex justify-between">
        <Skeleton className="h-3 w-24 bg-surface-hover" />
        <Skeleton className="h-3 w-20 bg-surface-hover" />
      </div>
      <Skeleton className="mt-4 h-7 w-48 bg-surface-hover" />
      <div className="mt-4 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex justify-between">
            <Skeleton className="h-4 w-52 bg-surface-hover" />
            <Skeleton className="h-4 w-8 bg-surface-hover" />
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
        <Skeleton className="h-4 w-44 bg-surface-hover" />
        <Skeleton className="h-9 w-16 rounded-xl bg-surface-hover" />
      </div>
    </Loading>
  );
}
