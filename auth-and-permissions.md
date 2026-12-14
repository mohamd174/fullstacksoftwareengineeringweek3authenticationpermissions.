# Authentication and authorization design

Access tokens are short-lived bearer JWTs (15 minutes). Refresh tokens last seven days, are sent only in an HttpOnly cookie, and are stored server-side only as bcrypt hashes. Every refresh replaces the stored hash, invalidating the previous refresh token.

The global `JwtAuthGuard` checks the `@Public()` metadata. Authenticated handlers read identity through `@CurrentUser()`; request bodies cannot impersonate a user. Community edit authorization checks the caller's Membership record and permits only the `ADMIN` role for that community.
