# AccessHub API Reference

Machine-readable specification: [`openapi.yaml`](openapi.yaml) (OpenAPI 3.1). `tests/openapi.contract.test.js` calls every
operation against a real database and validates the responses against it, so the two cannot drift apart.

## Conventions

- **Base URL:** `http://localhost:3000/api`
- **Format:** JSON request and response bodies (`Content-Type: application/json` is required for request bodies)
- **Authentication:** session cookie `accesshub.sid`, set by `POST /auth/login`
- **Field names:** camelCase in the API (`fullName`), snake_case in the database (`full_name`)
- **IDs:** returned as strings (PostgreSQL `BIGINT`)

### Error format

```json
{
  "status": "error",
  "message": "Validation failed",
  "details": { "email": "Please enter a valid email address" }
}
```
`details` is present only for field-level errors.

### Status codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 302 | Redirect (pages only, e.g. to `/login.html`) |
| 400 | Invalid input / rule violation |
| 401 | Not logged in, or session no longer valid |
| 403 | Logged in but not allowed (wrong role, disabled account, cross-site request) |
| 404 | Not found |
| 409 | Conflict (duplicate username / email, last-admin rule) |
| 413 | Request body too large (limit 10 KB) |
| 415 | Request body is not JSON |
| 429 | Too many requests (rate limit) |
| 503 | Database unavailable |

### Rate limits (per IP)

| Scope | Limit |
|---|---|
| All `/api` routes | 300 requests / 15 min |
| `POST /auth/login` | 5 **failed** attempts / 15 min |
| `POST /auth/register` | 5 / hour |

---

## Health

### `GET /health`
Public. Checks the app and the database.

**200**
```json
{ "status": "ok", "database": "connected", "dbTime": "...", "uptimeSeconds": 42, "timestamp": "..." }
```
**503** `{ "status": "error", "message": "Database unavailable" }`

---

## Auth

### `POST /auth/register`
Public. New accounts always get role `user` (a `role` field in the body is ignored).

**Body**
```json
{
  "username": "kranthi",
  "email": "kranthi@example.com",
  "fullName": "Kranthi Amanaganti",
  "password": "Kranthi@123",
  "confirmPassword": "Kranthi@123"
}
```
Rules: username 3-50 chars `[A-Za-z0-9_]`; valid email; password 8+ chars with upper, lower, number and special character.

**201** `{ "status": "success", "message": "Registration successful", "user": { ... } }`
**400** validation errors · **409** username / email already registered

### `POST /auth/login`
Public. `identifier` can be the username **or** the email (case-insensitive).

**Body** `{ "identifier": "kranthi", "password": "Kranthi@123" }`

**200** `{ "status": "success", "message": "Login successful", "user": { ... } }` + `Set-Cookie: accesshub.sid=...`
**400** missing fields · **401** `Invalid username or password` · **403** account disabled · **429** too many failed attempts

### `POST /auth/logout`
Destroys the session and clears the cookie. **200**

### `GET /auth/me`
Logged in. **200** `{ "status": "success", "user": { "id", "username", "email", "fullName", "role", "lastLoginAt", "createdAt" } }` · **401**

---

## Profile (any logged-in user)

### `GET /profile`
**200** `{ "status": "success", "profile": { "id", "username", "email", "fullName", "city", "state", "country", "role", "lastLoginAt", "createdAt", "updatedAt" } }`

### `PATCH /profile`
Only these fields can be changed: `fullName`, `email`, `city`, `state`, `country`.
Send only the fields you want to change. Empty strings become `null`.

**Body** `{ "city": "Hyderabad", "country": "India" }`

**200** updated profile · **400** validation / `No valid fields to update` · **409** email taken

### `PATCH /profile/password`
**Body**
```json
{ "currentPassword": "Old@1234", "newPassword": "New@5678", "confirmNewPassword": "New@5678" }
```
**200** `{ "status": "success", "message": "Password changed successfully", "otherSessionsRevoked": 1 }`
The current browser stays logged in (with a new session id); **all other sessions are logged out**.
**400** wrong current password / weak or identical new password

---

## Admin (role `admin` only)

All routes: **401** if not logged in, **403** if not an admin.

### `GET /admin/stats`
**200** `{ "status": "success", "stats": { "totalUsers", "activeUsers", "disabledUsers", "admins", "activeLast24h" } }`

### `GET /admin/users`

| Query param | Values | Default |
|---|---|---|
| `search` | text (username, email, full name; case-insensitive) | - |
| `role` | `user`, `admin` | all |
| `status` | `active`, `disabled` | all |
| `page` | 1, 2, ... | 1 |
| `pageSize` | 10, 20, 50 | 10 |
| `sortBy` | `id`, `username`, `email`, `role`, `createdAt`, `lastLoginAt` | `createdAt` |
| `sortDir` | `asc`, `desc` | `desc` |

Invalid values fall back to the defaults.

**200**
```json
{
  "status": "success",
  "users": [ { "id": "1", "username": "admin", "email": "...", "role": "admin", "isActive": true } ],
  "pagination": { "page": 1, "pageSize": 10, "total": 4, "totalPages": 1 }
}
```

### `GET /admin/users/:id`
**200** `{ "status": "success", "user": { ... } }` · **400** invalid id · **404**

### `POST /admin/users`
**Body**
```json
{
  "username": "sita", "email": "sita@example.com", "password": "Sita@1234",
  "fullName": "Sita", "city": "Chennai", "state": "Tamil Nadu", "country": "India",
  "role": "user", "isActive": true
}
```
`role` defaults to `user`, `isActive` to `true`.
**201** created user · **400** validation · **409** duplicate

### `PATCH /admin/users/:id`
Any of: `email`, `fullName`, `city`, `state`, `country`, `role`, `isActive`, `password` (reset).
- Disabling a user or resetting their password **logs them out everywhere**.
- An admin cannot remove their own admin role or disable themselves (**400**).
- The last active admin cannot be demoted or disabled (**409**).

**200** updated user · **400** · **404** · **409**

### `DELETE /admin/users/:id`
Deletes the user and all their sessions.
**200** `{ "status": "success", "message": "User \"sita\" deleted", "user": { "id", "username" } }`
**400** cannot delete yourself · **404** · **409** last active admin

---

## Pages (HTML)

| URL | Access |
|---|---|
| `/`, `/login.html`, `/register.html` | Public |
| `/dashboard`, `/profile` | Logged in (else redirect to `/login.html`) |
| `/admin` | Admin (else 403 page) |