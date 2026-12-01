# AccessHub Architecture

## 1. System Overview

```mermaid
flowchart LR
    subgraph Clients
        B["Browser<br/>HTML / CSS / JS"]
        D["DBeaver<br/>(developers / DBAs)"]
    end

    subgraph Server["Node.js + Express (localhost:3000)"]
        MW["Middleware<br/>logger, helmet, JSON parser,<br/>static, session, rate limit, CSRF"]
        R["Routes"] --> C["Controllers"] --> S["Services"]
        MW --> R
    end

    subgraph Docker["Docker container: accesshub-db"]
        PG[("PostgreSQL 18<br/>users, user_sessions")]
    end

    B -- "HTTP + session cookie" --> MW
    S -- "pg Pool, parameterized SQL" --> PG
    D -- "JDBC localhost:5432" --> PG
```

Both the website and DBeaver work on the **same database**. Business rules that must
always hold (valid roles, unique case-insensitive usernames/emails, bcrypt-only
passwords, `updated_at` maintenance) are enforced **inside PostgreSQL**, so they apply
no matter which client writes the data.

## 2. Backend Layers

| Layer | Folder | Responsibility |
|---|---|---|
| Entry point | `server.js` | Check DB connection, start HTTP server, graceful shutdown |
| App setup | `src/app.js` | Middleware order, mount routes |
| Routes | `src/routes/` | Map URL + HTTP method to a controller, attach auth middleware |
| Controllers | `src/controllers/` | Read request, validate, call service, send response |
| Services | `src/services/` | Business logic and SQL (parameterized) |
| Middleware | `src/middleware/` | Auth/RBAC, CSRF, rate limiting, logging, 404, errors |
| Config | `src/config/` | DB pool, sessions, security headers |
| Utils | `src/utils/` | Validators, password hashing, `AppError`, session helpers |

## 3. Middleware Order (`src/app.js`)

```
request
  -> requestLogger
  -> helmet (security headers, CSP)
  -> express.json (10 KB limit)
  -> express.static (public/)
  -> express-session (PostgreSQL store)
  -> /api: no-store -> apiLimiter -> csrfProtection -> API routes
  -> page routes (/dashboard, /profile, /admin)
  -> notFound (404)
  -> errorHandler (central JSON errors)
```

## 4. Request Lifecycle: Login

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser (login.js)
    participant E as Express
    participant A as auth.service
    participant DB as PostgreSQL

    U->>B: Submit username + password
    B->>E: POST /api/auth/login (JSON)
    E->>E: rate limit + CSRF checks
    E->>A: authenticate(identifier, password)
    A->>DB: SELECT user WHERE username/email = $1
    DB-->>A: row (or none)
    A->>A: bcrypt.compare (dummy hash if no user)
    A->>DB: UPDATE last_login_at
    A-->>E: public user (no password hash)
    E->>E: regenerate session, store userId
    E->>DB: INSERT session into user_sessions
    E-->>B: 200 + Set-Cookie accesshub.sid (HttpOnly, SameSite=Lax)
    B->>U: Redirect to /admin or /dashboard
```

On every later request, `requireAuth` loads the user **from the database** using the
session's `userId`. A user who was deleted, disabled or had their role changed
(from the website or from DBeaver) is affected immediately.

## 5. Database (ER Diagram)

```mermaid
erDiagram
    USERS {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        varchar username UK "3-50 chars, case-insensitive unique"
        varchar email UK "case-insensitive unique"
        text password_hash "bcrypt format enforced by CHECK"
        varchar full_name
        varchar city
        varchar state
        varchar country
        varchar role "user or admin"
        boolean is_active "default true"
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at "maintained by trigger"
    }

    USER_SESSIONS {
        varchar sid PK
        json sess "contains userId"
        timestamp expire "indexed, expired rows pruned"
    }

    USERS ||--o{ USER_SESSIONS : "logged in as (sess.userId)"
```

The link between `user_sessions` and `users` is **logical** (the user id lives inside
the `sess` JSON), so there is no foreign key. Sessions are deleted explicitly when a
user is deleted, disabled, or changes / is assigned a new password.

## 6. Security Layers

| Threat | Protection |
|---|---|
| SQL injection | Parameterized queries, whitelisted columns and sort fields, LIKE escaping |
| Password theft | bcrypt (cost 12), DB CHECK rejects non-bcrypt values |
| User enumeration / timing | Generic login error + dummy bcrypt compare |
| Session fixation / theft | Session regeneration, HttpOnly + SameSite cookies, `secure` in production |
| Privilege escalation | `requireAuth` / `requireRole`, field whitelists (mass assignment) |
| Stale access | Per-request DB check, session revocation |
| XSS | `textContent` rendering, strict Content Security Policy |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options` |
| CSRF | SameSite=Lax, Origin + Sec-Fetch-Site checks, JSON-only request bodies |
| Brute force / spam | Rate limits on login, registration and the whole API |
| Losing the last admin | Transactions with `SELECT ... FOR UPDATE` row locks |