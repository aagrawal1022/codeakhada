# 02 · Auth

Supabase Auth with two providers: **anonymous** (guests) and **Google**. Email and password are not offered. A profile row is created for every auth user by a database trigger, so application code never inserts profiles.

## Identity model

```mermaid
erDiagram
  auth_users ||--|| profiles : "trigger creates"
  auth_users {
    uuid id
    bool is_anonymous
    jsonb raw_user_meta_data
  }
  profiles {
    uuid id PK
    text handle UK
    text display_name
    text avatar_url
    bool is_guest
    bool is_admin
  }
```

- `profiles.handle` is `akhada-xxxx` for new users (`generate_handle()`, retried on collision). Users may rename it later (settings page, planned).
- `is_guest` mirrors `auth.users.is_anonymous` at creation and is flipped to `false` by `handle_user_linked` when the user links Google.
- `is_admin` is never set by the app. An owner sets it once in SQL. Clients cannot update it because the `authenticated` role has column-level `UPDATE` only on `handle`, `display_name`, `avatar_url`.

## Guest sign-in

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (/login form)
  participant A as signInAsGuest (Server Action)
  participant S as Supabase Auth
  participant D as Postgres trigger

  B->>A: POST form {next}
  A->>S: auth.signInAnonymously()
  S->>D: insert auth.users (is_anonymous=true)
  D->>D: handle_new_user(): insert profiles(handle=generate_handle(), is_guest=true)
  S-->>A: session (sets sb-* cookies via server client)
  A-->>B: redirect(next)
```

Notes:

- The whole flow is one Server Action; the browser never calls Supabase.
- Anonymous sign-ins are rate limited by Supabase (`rate_limit.anonymous_users`, 30 per hour per IP, set in `supabase/config.jsonc`).
- A guest's identity is the cookie. Clearing site data loses the account; the UI says so on `/login`.
- Guests appear on leaderboards with their random handle (`is_guest` is exposed so UIs can badge them).

## Google sign-in

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant A as signInWithGoogle (Server Action)
  participant S as Supabase Auth
  participant G as Google
  participant C as GET /auth/callback
  participant D as Postgres trigger

  B->>A: POST form {next}
  A->>S: auth.signInWithOAuth(google, redirectTo=/auth/callback?next=…)
  S-->>A: provider URL (PKCE verifier stored in cookie)
  A-->>B: redirect(provider URL)
  B->>G: consent
  G-->>B: redirect to Supabase /auth/v1/callback
  B->>S: Supabase completes OAuth
  S-->>B: redirect to SITE/auth/callback?code=…&next=…
  B->>C: GET /auth/callback?code
  C->>S: auth.exchangeCodeForSession(code) (uses PKCE cookie)
  S->>D: insert auth.users (first time) → handle_new_user()
  S-->>C: session cookies
  C-->>B: redirect(next) or /login?error=callback
```

- `redirectTo` is built from `NEXT_PUBLIC_SITE_URL`, so local and production differ by env, not code.
- Supabase only honours redirect targets in `auth.additional_redirect_urls` (`localhost:3000/**`, `codeakhada.vercel.app/**`, preview URLs). Add a custom domain there when one exists.
- `handle_new_user` copies `full_name`/`name` and `avatar_url` from Google's metadata into the profile.
- The Google provider itself must be configured in the Supabase dashboard (client id and secret); until then the button lands on `/login?error=google`.

## Linking a guest to Google

`linkGoogleAccount()` calls `auth.linkIdentity({ provider: "google" })`, which needs `enable_manual_linking = true` (set). The flow is the same as sign-in, but the existing anonymous user gains a Google identity and keeps its `id`, so every submission stays attached. The `on_auth_user_linked` trigger fires on `is_anonymous` changing and sets `is_guest=false`, filling `display_name`/`avatar_url` if empty. The settings page that exposes this is tracked as a ticket.

## Sign-out

`signOut()` calls `auth.signOut()` on the server client (clears cookies) and redirects to `/`.

## Session resolution during a request

```mermaid
flowchart TD
  A[getSession] --> B{auth.getUser}
  B -- null --> N[return null]
  B -- user --> C[select * from profiles where id = user.id]
  C -- missing --> N
  C -- row --> R[return {user, profile}]
```

`requireUser(nextPath)` redirects to `/login?next=` on null. `requireAdmin(nextPath)` additionally redirects non-admins to `/`. `getAdminSession()` is the non-redirecting variant for actions.

## Failure cases

| Case | Behaviour |
|---|---|
| Anonymous sign-ins disabled or rate limited | `/login?error=guest` |
| Google provider not configured | `/login?error=google` |
| Callback without `code`, or exchange fails (expired, reused) | `/login?error=callback` |
| `next` not a safe relative path | falls back to `/play` |
| Profile row missing (should not happen; trigger failed) | treated as signed out |
