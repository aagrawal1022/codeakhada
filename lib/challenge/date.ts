/**
 * The single home of "what day is it" for CodeAkhada.
 * A challenge day is a UTC calendar date. Day D opens at D 00:00 UTC and closes
 * at D+1 00:00 UTC, when its results unlock. No other module may compare dates.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** YYYY-MM-DD for the UTC date `now` falls on. */
export function todayUtc(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
}

/** Shift a YYYY-MM-DD string by whole days. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function yesterdayUtc(now: Date = new Date()): string {
  return addDays(todayUtc(now), -1);
}

/** True for a well-formed, real calendar date such as 2026-11-26 (rejects 2026-02-30). */
export function isValidDateParam(value: string | undefined | null): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Results for `date` are visible: the day has ended. */
export function isChallengeClosed(date: string, now: Date = new Date()): boolean {
  return date < todayUtc(now);
}

/** `date` is the day currently being played. */
export function isChallengeOpen(date: string, now: Date = new Date()): boolean {
  return date === todayUtc(now);
}

export function isChallengeInFuture(date: string, now: Date = new Date()): boolean {
  return date > todayUtc(now);
}

/** The instant the current day closes: next 00:00 UTC. */
export function nextRolloverUtc(now: Date = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0),
  );
}

export function msUntilRollover(now: Date = new Date()): number {
  return Math.max(0, nextRolloverUtc(now).getTime() - now.getTime());
}

/** "26 Nov 2026" in the viewer's locale-neutral English. Always the UTC date. */
export function formatDateLong(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Day number since launch, for share cards ("CodeAkhada #42"). Launch day is #1. */
export const LAUNCH_DATE = "2026-11-26";

export function dayNumber(date: string): number {
  const [y1, m1, d1] = LAUNCH_DATE.split("-").map(Number);
  const [y2, m2, d2] = date.split("-").map(Number);
  const diff = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
  return Math.floor(diff / 86_400_000) + 1;
}
