# CourtOrdered.me — WebDev 2 Project (Milestone 1)

**Theme and main collection:** This project is themed around CourtOrdered.me, a veteran-owned company offering $1/hr self-paced online court-ordered courses such as Anger Management, Parenting, Co-Parenting, and Substance Abuse Education. The one main collection is **courses**: each course has an `id`, `title`, `category`, `hours`, `priceUsd` (always `hours * 1`, because pricing is $1 per hour), `format` ("Self-paced online"), `summary`, and `certificateIncluded` (true). Browsing courses is public; adding, editing, and deleting courses will be private and limited to the admin role in later milestones, and members will be able to sign up and send inquiries.

> **House Rules:** CourtOrdered.me courses are informational and educational only and are not legal, medical, or clinical advice. We do not guarantee court acceptance: each court, judge, or probation officer decides whether to accept a course, so please confirm acceptance with your court before enrolling. If a court rejects your certificate, you can request a full refund by uploading the rejection through the portal.

## Run it (one command after install)

```bash
npm install && npm start
```

The server listens on `process.env.PORT`, default **3000**, so open http://localhost:3000. To use another port: `PORT=4000 npm start`. Optionally copy `.env.example` to `.env` for local settings (`.env` is git-ignored and never committed).

Run the automated checks with `npm test`.

## Routes

| Verb | URL | Purpose |
| --- | --- | --- |
| GET | `/` | CourtOrdered.me overview, list of endpoints, House Rules disclaimer |
| GET | `/about` | About CourtOrdered.me: $1/hr self-paced online, veteran-owned, refund policy, disclaimer |
| GET | `/health` | Health check (`{ "status": "ok" }`) |
| GET | `/api/courses` | List all courses (optional `?category=Parenting`, case-insensitive) |
| GET | `/api/courses/:id` | One course (JSON 404 `{ "error": "Course not found" }` if the id does not exist) |
| POST | `/api/course-inquiries` | Send a course inquiry; reads JSON or URL-encoded form bodies; answers with what it received (nothing stored yet) |

Any other address or method returns a JSON 404 `{ "error": "Not found", "method": ..., "path": ... }`. A malformed JSON body returns a 400 `{ "error": "Malformed JSON body" }` and the server keeps running.

## Example curl commands

```bash
curl -i http://localhost:3000/
curl -i http://localhost:3000/about
curl -i http://localhost:3000/health
curl -i http://localhost:3000/api/courses
curl -i "http://localhost:3000/api/courses?category=Parenting"
curl -i http://localhost:3000/api/courses/1
curl -i http://localhost:3000/api/courses/999        # 404

# POST with JSON
curl -i -X POST http://localhost:3000/api/course-inquiries \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Student","course":"Anger Management"}'

# POST with a form body
curl -i -X POST http://localhost:3000/api/course-inquiries \
  -d "name=Test Student" -d "course=Parenting"

# POST with no body
curl -i -X POST http://localhost:3000/api/course-inquiries

# Malformed JSON -> 400
curl -i -X POST http://localhost:3000/api/course-inquiries \
  -H "Content-Type: application/json" -d '{bad json'

# Unknown route -> 404
curl -i http://localhost:3000/nope
curl -i -X POST http://localhost:3000/nope
```

## Project layout

```
server.js         starts the server (port from process.env.PORT, default 3000)
app.js            builds the Express app: body parsers, routers, 404 handler, error handler
routes/pages.js   /, /about, /health
routes/courses.js /api/courses routes and the POST /api/course-inquiries
data/courses.js   5 starter courses (in memory for now)
test/m1.test.js   automated Milestone 1 checks (npm test)
.env.example      safe example config (PORT=3000)
```

Middleware order in `app.js`: body parsers first (so routes can read `req.body`), then routes, then the 404 handler (only reached if nothing matched), then the error handler last (it has four arguments, which is how Express knows it handles errors).

## Planned demo accounts (Milestone 4)

These are **local demo seed accounts planned for Milestone 4**. They are **not active in Milestone 1** (there are no logins yet).

| Email | Role |
| --- | --- |
| `student@courtordered.me` | `member` |
| `admin@courtordered.me` | `admin` |

Demo-only passwords will be set when Milestone 4 adds registration and login with salted password hashes.

## Coming next

- **M2:** full REST API for `courses` (POST 201, PUT, DELETE 204), request logger, static files, error middleware, and a Vue front-end page.
- **M3:** move `courses` into MongoDB or MySQL, validation (400 errors), config in `.env`, seed script.
- **M4:** register/login, sessions, logout, member/admin roles enforced on the server (401/403), hygiene pass, reflection.

## Secrets

No secrets in the repo: use `.env` (ignored by git) for local settings and `.env.example` (safe placeholder values) to document them.
