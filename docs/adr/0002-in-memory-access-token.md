# ADR 0002 — Access token in memory, refresh token in an httpOnly cookie

**Status**: Accepted

## Context

The SPA needs to authenticate every API call and every WebSocket handshake. The three usual options:

1. **Token in `localStorage`.** Survives reloads, trivially readable by any script that runs on the
   page. One XSS is a permanent credential theft — the attacker keeps the token after the tab is
   closed.
2. **Session cookie for everything.** Immune to script access, but it is sent on every request to the
   origin, which makes CSRF the new problem, and it does not fit the `Authorization: Bearer` header
   the Socket.IO handshake and the API guard both expect.
3. **Split**: a short-lived token held in JavaScript memory, and a long-lived credential in an
   `httpOnly` cookie that JavaScript cannot read.

## Decision

Option 3.

- The **access token** is a JWT with a 15-minute default lifetime (`JWT_EXPIRY`), returned in the
  login response body and kept in a Zustand store (`auth-store.ts`). It is never written to
  `localStorage`, `sessionStorage` or a cookie.
- The **refresh token** is opaque, stored hashed in `refresh_tokens`, and returned as an `httpOnly`
  cookie scoped to `REFRESH_COOKIE_PATH` (`/api/auth` in Docker), so it is not even sent on ordinary
  API calls.
- `lib/api.ts` retries a request **once** after a `401` by calling `/auth/refresh`; concurrent
  refreshes are collapsed into a single in-flight promise (`pendingRefresh`).
- On page load the SPA has no token and silently obtains one from the cookie.
- Refresh tokens rotate on every use, and `users.token_version` invalidates every issued access
  token at once.

## Consequences

**We get** a stolen access token that is useless within 15 minutes, a refresh credential that script
injection cannot read, no CSRF surface on the API itself (the bearer header is required, and the
refresh cookie is path-scoped), and a server-side kill switch for every session.

**We accept** an extra round trip on every page load, before the first authenticated request can go
out. The `AuthProvider` covers it, but it is a real cost on a cold load.

**We accept** that every open tab refreshes independently — there is no cross-tab broadcast. The
`pendingRefresh` collapse is per-tab, so several tabs can each rotate the refresh token in turn. This
works because rotation revokes only the value it replaces, not the whole family.

**We accept** that an XSS during an active session can still read the in-memory token and use it for
its remaining lifetime. This is a smaller window than `localStorage`, not zero risk. The CSP is the
mitigation that matters here.
