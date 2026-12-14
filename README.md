# AccessHub

A complete **Login and User Management** web application built with **Node.js, Express
and PostgreSQL**: registration, login/logout, role-based access control, user profiles
and a full admin CRUD panel. Data can be managed from the website **and** directly
from a SQL client such as DBeaver, with the database enforcing the same rules for both.

## Features

- User registration with server + client validation
- Login with username **or** email, logout, PostgreSQL-backed sessions
- Role-based access control (`user`, `admin`), protected pages and APIs
- User dashboard and profile management (details + password change)
- Admin panel: create, view, search, filter, sort, paginate, update, disable and delete users
- Safety rules: admins cannot delete/demote themselves, the last admin is protected
- Security: bcrypt, parameterized SQL, strict CSP, CSRF checks, rate limiting, secure cookies
- Automated API tests (43) against an isolated test database

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Backend | Node.js (22+), Express 5 |
| Database | PostgreSQL 18 (Docker), `pg` (node-postgres) |
| Auth | `express-session` + `connect-pg-simple`, `bcryptjs` |
| Security | `helmet`, `express-rate-limit` |
| Testing | Node built-in test runner, `supertest` |
| Tooling | Docker Compose, Git, VS Code, DBeaver |

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the system diagram, request
lifecycle, ER diagram and security layers, and [docs/API.md](docs/API.md) for the
full API reference.

## Getting Started

### Prerequisites

- Node.js 22 or newer
- Docker Desktop
- Git

### 1. Clone and install

```bash
git clone https://github.com/AmanagantiKranthi/access-hub.git
cd access-hub
npm install
```

### 2. Configure environment

```bash
cp .env.example .env            # Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`:
- set a strong `POSTGRES_PASSWORD`
- set `SESSION_SECRET` to a random value:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

### 3. Start the database and create the schema

```bash
npm run db:up
npm run db:schema
```

### 4. Create the first admin

```bash
npm run db:psql
```
```sql
INSERT INTO users (username, email, password_hash, full_name, role)
VALUES ('admin', 'admin@example.com', crypt('Change@Me123', gen_salt('bf', 12)), 'System Administrator', 'admin');
\q
```

### 5. Run the app

```bash
npm run dev
```

Open http://localhost:3000 and log in as `admin`.

## npm Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start with auto-restart on file changes |
| `npm start` | Start normally |
| `npm test` | Run the API test suite (uses `accesshub_test`) |
| `npm run db:up` / `db:down` | Start / stop the PostgreSQL container (data is kept) |
| `npm run db:status` | Container health |
| `npm run db:logs` | Follow database logs |
| `npm run db:psql` | Open a SQL prompt |
| `npm run db:schema` | Apply `db/schema.sql` (safe to re-run) |
| `npm run db:create:test` / `db:schema:test` | Create and prepare the test database (once) |

## Running Tests

```bash
npm run db:create:test   # first time only
npm run db:schema:test   # first time and after schema changes
npm test
```

Tests always use the separate `accesshub_test` database and refuse to run against any
database whose name does not end in `_test`.

## Managing Data from DBeaver

| Setting | Value |
|---|---|
| Host / Port | `localhost` / `5432` |
| Database | `accesshub_db` |
| User / Password | values from `.env` |

Passwords must be stored as bcrypt hashes. Create them in SQL with
`crypt('Password@123', gen_salt('bf', 12))`; plain text is rejected by a CHECK constraint.

## Project Structure

```
├── db/schema.sql            # tables, constraints, indexes, trigger
├── docs/                    # architecture + API docs
├── private/                 # protected HTML (served only after auth checks)
├── public/                  # public HTML, CSS, browser JS
├── src/
│   ├── app.js               # Express app and middleware order
│   ├── config/              # db pool, session, security headers
│   ├── controllers/         # HTTP request/response handling
│   ├── middleware/          # auth/RBAC, CSRF, rate limits, logging, errors
│   ├── routes/              # API and page routes
│   ├── services/            # business logic and SQL
│   └── utils/               # validators, password hashing, errors
├── tests/                   # API tests
├── docker-compose.yml       # PostgreSQL service
└── server.js                # entry point, graceful shutdown
```

## License

MIT. See [LICENSE](LICENSE).

## Docker and Deployment

Run the complete stack (app + database) in Docker:

```bash
npm run stack:up      # http://localhost:8080
npm run stack:down
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the production checklist, hosting
options and database backup / restore.
