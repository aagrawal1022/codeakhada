# 01 · Request lifecycle

What happens, in order, when a browser requests any CodeAkhada URL.

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant P as proxy.ts (Vercel edge)
  participant R as Route (RSC render)
  participant S as Supabase Auth
  participant D as Postgres

  B->>P: GET /play (cookies: sb-*-auth-token)
  P->>S: auth.getUser() with request cookies
  S-->>P: user or null (+ refreshed tokens)
  alt protected path and no user
    P-->>B: 307 → /login?next=/play
  else /login and user
    P-->>B: 307 → next or /play
  else
    P->>R: NextResponse.next with refreshed cookies
    R-->>B: static shell streamed immediately (header, footer, Suspense fallbacks)
    R->>R: Suspense child: await connection() / cookies()
    R->>D: queries (user client under RLS, or service role)
    D-->>R: rows
    R-->>B: dynamic content streamed into the shell
  end
```

## 1. Proxy (`proxy.ts` → `lib/supabase/proxy.ts`)

Runs on every request except static assets (see the `matcher`). It:

1. Builds a Supabase server client from the request cookies.
2. Calls `auth.getUser()`. This validates the JWT against Supabase Auth and, if the access token is near expiry, rotates it. Rotated cookies are copied onto the response.
3. Redirects signed-out visitors away from `/play`, `/settings` and `/admin` (prefix match) to `/login?next=<path>`.
4. Redirects signed-in visitors away from `/login` to `next` (if it is a safe relative path) or `/play`.

The proxy is a fast path, not the security boundary. Every page and action re-checks the session.

## 2. Rendering with Cache Components

`next.config.ts` enables `cacheComponents` and `partialPrefetching`. Consequences that shape every page:

- Each route is **partially prerendered**: the static shell (layout, headings, Suspense fallbacks) is built at deploy time and served instantly; anything that depends on the request streams in afterwards.
- Code that reads request state (`cookies()`, `params`, `searchParams`) or unstable values (`new Date()`, `Date.now()`, `Math.random()`) must run **inside a `<Suspense>` child** and **after** a request-time signal. We use `await connection()` from `next/server` as that signal wherever a component computes "today" before touching cookies. Otherwise `next build` fails with `blocking-prerender-*`.
- Pattern used everywhere:

```tsx
export default function Page({ params }: PageProps<"/x/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Content params={params} />   {/* awaits params, calls connection(), queries */}
    </Suspense>
  );
}
```

- The header's user menu is itself a Suspense island, so the shell never waits on auth.

### Loading feedback

Three reusable layers give feedback within a frame of any click (issue #25):

| Layer | Mechanism | Where |
|---|---|---|
| Route transitions | `loading.tsx` per route built from `components/ui/skeleton.tsx`; the same skeletons are the in-page `<Suspense>` fallbacks, so first paint and navigation look identical | `app/loading.tsx`, `app/play/loading.tsx`, `app/leaderboard/**/loading.tsx`, `app/u/[handle]/loading.tsx`, `app/admin/loading.tsx` |
| Links | `PendingLink` / `ButtonLink` (`components/ui/pending-link.tsx`) read `useLinkStatus()` and render a spinner while the target is loading | header, hero CTAs, leaderboard day arrows, admin breadcrumbs |
| Forms and actions | `SubmitButton` (`components/ui/submit-button.tsx`) reads `useFormStatus()` and swaps in a spinner plus a pending label; client components that call actions in `useTransition` show the same spinner | sign-in, sign-out, Start, archive, composer, runner submit, question form |

Skeleton roots carry `role="status"`, `aria-busy` and a visually hidden "Loading…" so assistive tech gets the same signal.

## 3. The two Supabase clients

| Client | File | Credentials | RLS | Used for |
|---|---|---|---|---|
| User server client | `lib/supabase/server.ts` | publishable key + the request's cookies | applies | identifying the user (`getSession`), reading the user's own profile |
| Service-role client | `lib/server/admin-client.ts` | `SUPABASE_SERVICE_ROLE_KEY`, `server-only` | bypassed | every read and write done on the user's behalf after the session is verified, grading, admin |
| Browser client | `lib/supabase/client.ts` | publishable key | applies | reserved for auth calls; not used for data |

`getSession()` (`lib/auth/session.ts`) is wrapped in React `cache`, so a layout, a page and an action in the same request share one `getUser()` round trip. It returns `{ user, profile }` or `null`.

Why the service role after verification instead of relying on RLS for writes: grading must read `question_answers`, which no client role may see, and writes must enforce invariants (one submission per day, no edits after submit) that are easier to guarantee in one place. RLS remains as defence in depth; see [07](07-data-model-and-security.md).

## 4. Server Actions

Every mutation is a Server Action in `actions/`. The browser POSTs to the current route with the action id; Next runs the function on the server and streams back the result and any revalidated tree.

Conventions (enforced by review, see `CLAUDE.md`):

1. `"use server"` at the top of the file.
2. First statement: `const session = await getSession()`; return `{ ok: false, error }` if missing. Admin actions use `getAdminSession()`.
3. Validate input with zod before touching the database.
4. Use the service-role client for the work.
5. Return `ActionResult<T>` = `{ ok: true, data } | { ok: false, error }`. Never throw to the client. Log the real error with `console.error` (visible in Vercel logs).
6. Call `revalidatePath` for pages whose data changed.
7. Long or external work (the Claude grader) runs in `after()`, which executes after the response is sent but within the same function invocation.

Form actions must return `void`, so form-bound wrappers exist where needed (`startChallengeForm`).

## 5. Route handlers

Only one exists: `GET /auth/callback`, which exchanges the OAuth `code` for a session cookie and redirects. See [02](02-auth.md).

## 6. Errors and not-found

- Invalid dynamic params (`/results/not-a-date`, `/u/BAD HANDLE`) call `notFound()` after a regex check so no query runs.
- Unauthenticated page loads `redirect()` to `/login?next=`; non-admins on `/admin` are redirected to `/`.
- Database errors inside Server Components throw and surface through Next's error boundary (default page for now; a custom `app/error.tsx` is tracked as a ticket).
- Server Action failures are returned, not thrown, and rendered inline by the client component that called them.

## 7. What is cached

Nothing is cached with `"use cache"` yet. All data is per request. The static shell is the only prerendered artefact. When traffic justifies it, candidates are the published challenge body for a date (immutable once the day is over) and leaderboards for closed days.
