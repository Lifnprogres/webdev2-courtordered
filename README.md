# CourtOrdered.me — WebDev 2 Project (Milestone 4)

**Theme and main collection:** CourtOrdered.me is a veteran-owned company offering $1/hr self-paced online court-ordered courses such as Anger Management, Parenting, Co-Parenting, Substance Abuse Education, and Impulse Control & Decision Making. The one main collection is **courses**, stored in **MongoDB**. Anyone can browse courses; only signed-in **admins** can add, edit, or delete them. Visitors can register as **members**.

> **House Rules:** CourtOrdered.me courses are informational and educational only and are not legal, medical, or clinical advice. We do not guarantee court acceptance: each court, judge, or probation officer decides whether to accept a course, so please confirm acceptance with your court before enrolling. If a court rejects your certificate, you can request a full refund by uploading the rejection through the portal.

## Branches and milestone tags

- **`main` (graded final):** Complete full-stack app integrating Milestones 1–4.
- **`milestone-1` (tag):** Milestone 1 — Running Express server.
- **`m2-api-frontend` (branch) / `milestone-2` (tag):** Milestone 2 — REST API + Vue 3 CDN front end.
- **`m3-mongodb` (branch) / `milestone-3` (tag):** Milestone 3 — MongoDB persistence, validation, and seed script.
- **`m4-auth-roles` (branch) / `milestone-4` (tag):** Milestone 4 — Salted-hash auth, sessions, and server-enforced roles.

## Setup (step by step)

You need **Node.js 20+** and **MongoDB** running locally on `127.0.0.1:27017`.

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start MongoDB**
   - System install: `sudo systemctl start mongod` (or `brew services start mongodb-community` on macOS)
   - MongoDB tarball: `mongod --dbpath ~/mongodb-data --bind_ip 127.0.0.1 --port 27017 --fork --logpath ~/mongodb-data/mongod.log`
3. **Create your local config** (`.env` is git-ignored, so every machine makes its own)
   ```bash
   cp .env.example .env
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the printed value into `.env` as `SESSION_SECRET=...`. `.env` holds `PORT`, `MONGODB_URI`, and `SESSION_SECRET`; the server refuses to start without a session secret.
4. **Load starter data** (5 courses + 2 demo accounts)
   ```bash
   npm run seed
   ```
   Safe to run again: courses are matched by title and accounts by email, so nothing is duplicated.
5. **Start the app**
   ```bash
   npm start
   ```
   Open http://localhost:3000, log in with a demo account below, and try it.
6. **Run the tests** (optional): `npm test` — 37 checks covering Milestones 1-4, run against a separate database, `courtordered_webdev2_test`, which the tests wipe and re-seed. Your dev data is never touched.

## Demo accounts (local only)

| Role | Email | Demo password | Can do |
| --- | --- | --- | --- |
| `member` | `student@courtordered.me` | `CoDemo-Member-2026!` | browse courses; add/edit/delete gets **403** |
| `admin` | `admin@courtordered.me` | `CoDemo-Admin-2026!` | browse, add, edit, delete courses |

These are **demo-only passwords for local grading**, created by `npm run seed`. Only salted bcrypt hashes are stored in the database. They are not secrets and must never be reused on a real deployment. New accounts from **Register** are always `member`; admins are created only by the seed script.

## How auth works

- **Passwords:** `bcryptjs` with cost 10. Every hash has its own random salt built in (`$2b$10$...`), so the same password never produces the same hash, and hashes cannot be reversed. Plain-text passwords are never stored or logged.
- **Sessions:** `express-session` with a MongoDB store (`connect-mongo`, collection `sessions`). The server keeps `userId` and `role`; the browser only gets the signed session ID in the `co.sid` cookie.
- **Cookie flags:** `httpOnly` (page scripts can't read it), `sameSite: 'lax'` (not sent on cross-site POSTs), `secure` when `NODE_ENV=production` (HTTPS only), 2-hour lifetime.
- **Login** regenerates the session ID (prevents session fixation) and gives the same "Invalid email or password" message for a wrong email or wrong password.
- **Logout** destroys the session in MongoDB and clears the cookie, so replaying the old cookie gets **401**.
- **Roles are enforced on the server** (`middleware/auth.js`). Hiding the admin buttons in Vue is only convenience:
  - signed out → **401** `{ "error": "Unauthorized: please sign in" }`
  - signed in as member → **403** `{ "error": "Forbidden: requires role admin" }`

## Routes

| Verb | URL | Who | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | public | 200 Vue page | |
| GET | `/about`, `/health`, `/api/overview` | public | 200 | |
| GET | `/api/courses` (optional `?category=`) | public | 200 | |
| GET | `/api/courses/:id` | public | 200 | 404 |
| POST | `/api/courses` | admin | **201** + course | 400, 401, 403 |
| PUT | `/api/courses/:id` | admin | 200 + course | 400, 401, 403, 404 |
| DELETE | `/api/courses/:id` | admin | **204** | 401, 403, 404 |
| POST | `/api/auth/register` | public | **201** `{ user }` (signed in) | 400, 409 |
| POST | `/api/auth/login` | public | 200 `{ user }` + `co.sid` cookie | 400, 401 |
| POST | `/api/auth/logout` | anyone | 200, session destroyed | |
| GET | `/api/auth/me` | signed in | 200 `{ user }` | 401 |
| POST | `/api/course-inquiries` | public | 200 echo (Milestone 1) | |

Validation errors are **400** `{ "error": "Validation failed", "details": [...] }` (course `title`, `category`, `summary` non-empty strings, `hours` a positive number; email valid, password at least 8 characters). Bad or unknown ids are **404** `{ "error": "Course not found" }`. Malformed JSON is **400**, unknown routes **404**, unexpected errors a generic **500**.

## Example curl session

```bash
# admin login, saving the session cookie to a file
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@courtordered.me","password":"CoDemo-Admin-2026!"}'
curl -i -b cookies.txt -X POST http://localhost:3000/api/courses -H "Content-Type: application/json" \
  -d '{"title":"Test Course","category":"Testing","hours":3,"summary":"Temporary test course."}'   # 201
curl -i -b cookies.txt -X POST http://localhost:3000/api/auth/logout
curl -i -X POST http://localhost:3000/api/courses -H "Content-Type: application/json" -d '{}'       # 401
```

## Middleware order (app.js)

1. request logger → 2. JSON + form body parsers → 3. static files (`public/`) → 4. sessions → 5. routes (`/`, `/api/auth`, `/api/courses`, `/api/course-inquiries`) → 6. 404 handler → 7. 4-argument error handler. Sessions come after static files so CSS/JS requests skip the session lookup.

## Project layout

```
server.js                    loads .env, checks SESSION_SECRET, connects to MongoDB, then starts
app.js                       middleware in order, session config, routers, 404, error handler
db/mongo.js                  one shared MongoDB connection + indexes (unique user email)
models/courseValidation.js   course validation + whitelist, ObjectId check, priceUsd = hours * 1
models/userValidation.js     email/password validation, safe user fields
middleware/auth.js           requireAuth (401) and requireRole (401/403)
middleware/                  logger, notFound, errorHandler
routes/auth.js               register, login, logout, me
routes/courses.js            REST API for /api/courses (writes are admin-only)
routes/pages.js              /about, /health, /api/overview
routes/inquiries.js          POST /api/course-inquiries
scripts/seed.js              idempotent seed: 5 courses + 2 demo accounts (npm run seed)
public/                      Vue 3 front end: catalog, login/register/logout, admin controls
test/                        npm test: Milestone 1-4 checks
.env.example                 safe placeholder config (copy to .env)
```

## Hygiene checklist

- Secrets (`SESSION_SECRET`, `MONGODB_URI`) live only in `.env`, which is git-ignored; `.env.example` has placeholders.
- No `node_modules`, `.env`, or real secrets in any commit (checked across all branches).
- `npm audit`: 0 known vulnerabilities at the time of submission.
- Request bodies are never passed to MongoDB directly: fields are type-checked and whitelisted.
- Error responses never include stack traces.

## Database choice (MongoDB)

I chose MongoDB because each CourtOrdered.me course is naturally one self-contained document with fields like title, category, hours, and summary, which maps cleanly to the JSON my Node/Express API already sends and receives. It also let me keep login sessions in the same database with `connect-mongo`, so courses, users, and sessions all live in one place without setting up a second storage system. Because MongoDB does not require rigid schema migrations, I could grow the data from Milestone 3 to Milestone 4, adding the users collection and roles, without rewriting tables.

## Reflection

This app is a small catalog for CourtOrdered.me, a veteran-owned business that sells $1-per-hour self-paced online courses that people take because a court asked them to. Anyone can browse the courses and filter them by category. Visitors can register, which always makes them a member, and an admin can add, edit, or delete courses from the same Vue page without a reload. Behind that page is an Express REST API with the data in MongoDB, a seed script that sets up the starter courses and two demo accounts, and server-side sessions for login.

The concept that was hardest to make real was authorization, meaning roles that actually hold up on the server. Early on it was tempting to think of "admin only" as hiding the Edit and Delete buttons. Writing the tests changed that: a test does not click buttons, it just sends a DELETE request, and with no server check that request would work. So the real rule lives in one small middleware, `requireRole("admin")`, placed in front of the POST, PUT, and DELETE routes. Getting the difference between 401 and 403 right took some thought too. 401 means "I don't know who you are," and 403 means "I know who you are, and the answer is no." Logout was the other surprise. Deleting the cookie in the browser is not enough, because someone holding a copy of the cookie could still use it. The session has to be destroyed in the MongoDB store, and the test proves it by replaying the old cookie and expecting a 401.

The other lesson was about honest copy. This business sits close to legal topics, so every course description had to stay informational. The site never promises that a court will accept a course and never gives legal or clinical advice, and an automated test checks for that wording. If I kept building, I would add enrollments as a second collection, rate limiting on login, and CSRF tokens for extra protection beyond SameSite cookies.
