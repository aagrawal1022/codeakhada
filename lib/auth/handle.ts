/** Handle rules shared by the settings form and the Server Action. Mirrors the DB check. */

export const HANDLE_RE = /^[a-z0-9][a-z0-9-]{2,23}$/;

const RESERVED = new Set([
  "admin",
  "api",
  "auth",
  "login",
  "logout",
  "play",
  "results",
  "leaderboard",
  "settings",
  "u",
  "me",
  "codeakhada",
  "akhada",
  "support",
  "help",
]);

export function normaliseHandle(input: string): string {
  return input.trim().toLowerCase();
}

export function validateHandle(input: string): { ok: true; handle: string } | { ok: false; error: string } {
  const handle = normaliseHandle(input);
  if (!HANDLE_RE.test(handle)) {
    return {
      ok: false,
      error: "3 to 24 characters, lowercase letters, digits and hyphens, starting with a letter or digit.",
    };
  }
  if (RESERVED.has(handle) || handle.startsWith("akhada-")) {
    return { ok: false, error: "That handle is reserved." };
  }
  return { ok: true, handle };
}
