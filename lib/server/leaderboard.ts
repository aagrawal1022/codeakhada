import "server-only";

import { adminClient } from "./admin-client";
import type { Database } from "@/lib/supabase/database.types";

export type LeaderboardRow = Database["public"]["Views"]["leaderboard_daily"]["Row"];

/** Ranked rows for a closed day. The view itself hides days that are still open. */
export async function getLeaderboard(date: string, limit = 100): Promise<LeaderboardRow[]> {
  const { data, error } = await adminClient()
    .from("leaderboard_daily")
    .select("*")
    .eq("challenge_date", date)
    .order("rank", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function getUserRank(date: string, userId: string): Promise<LeaderboardRow | null> {
  const { data } = await adminClient()
    .from("leaderboard_daily")
    .select("*")
    .eq("challenge_date", date)
    .eq("user_id", userId)
    .maybeSingle();
  return data ?? null;
}

export interface ProfileSummary {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  isGuest: boolean;
  createdAt: string;
  daysPlayed: number;
  bestRank: number | null;
  averageScore: number | null;
  history: { date: string; score: number | null; rank: number | null }[];
}

export async function getProfileSummary(handle: string): Promise<ProfileSummary | null> {
  const db = adminClient();
  const { data: profile } = await db
    .from("profiles")
    .select("id, handle, display_name, avatar_url, is_guest, created_at")
    .eq("handle", handle)
    .maybeSingle();
  if (!profile) return null;

  const { data: rows } = await db
    .from("leaderboard_daily")
    .select("challenge_date, total_score, rank")
    .eq("user_id", profile.id)
    .order("challenge_date", { ascending: false })
    .limit(60);

  const history = (rows ?? []).map((r) => ({ date: r.challenge_date!, score: r.total_score, rank: r.rank }));
  const scores = history.map((h) => h.score).filter((s): s is number => s !== null);
  const ranks = history.map((h) => h.rank).filter((r): r is number => r !== null);

  return {
    id: profile.id,
    handle: profile.handle,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    isGuest: profile.is_guest,
    createdAt: profile.created_at,
    daysPlayed: history.length,
    bestRank: ranks.length ? Math.min(...ranks) : null,
    averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    history,
  };
}
