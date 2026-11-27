import type { Metadata } from "next";
import { connection } from "next/server";
import { answerDoubt, draftDoubt, mergeDoubtFile, setDoubtStatus } from "@/actions/doubts";
import { DoubtReview } from "@/components/admin/doubt-review";
import { listDoubtSubmissions } from "@/lib/server/doubt-queries";

export const metadata: Metadata = { title: "Learner doubts" };

export default async function AdminDoubtsPage() {
  await connection();
  const items = await listDoubtSubmissions();
  const open = items.filter((i) => i.status === "submitted").length;
  return (
    <div>
      <h1 className="text-2xl font-bold">Learner doubts</h1>
      <p className="mt-1 text-sm text-fg-muted">
        {open} waiting, {items.length - open} handled. Draft with Claude, edit, answer. Merging gives you the file to add in a pull
        request; content stays in the repo.
      </p>
      {items.length === 0 ? (
        <p className="mt-6 rounded-card border border-dashed border-border p-6 text-center text-sm text-fg-muted">No doubts asked yet.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((item) => (
            <li key={item.id}>
              <DoubtReview item={item} actions={{ draftDoubt, answerDoubt, setDoubtStatus, mergeDoubtFile }} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
