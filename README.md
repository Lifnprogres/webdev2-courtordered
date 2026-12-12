# CourtOrdered.me — WebDev 2 Project (Milestone 2)

**Theme and main collection:** CourtOrdered.me is a veteran-owned company offering $1/hr self-paced online court-ordered courses such as Anger Management, Parenting, Co-Parenting, Substance Abuse Education, and Impulse Control & Decision Making. The one main collection is **courses**: each course has an `id`, `title`, `category`, `hours`, `priceUsd` (always `hours * 1`, set by the server), `format`, `summary`, and `certificateIncluded`.

> **House Rules:** CourtOrdered.me courses are informational and educational only and are not legal, medical, or clinical advice. We do not guarantee court acceptance: each court, judge, or probation officer decides whether to accept a course, so please confirm acceptance with your court before enrolling. If a court rejects your certificate, you can request a full refund by uploading the rejection through the portal.

## Run it (one command after install)

```bash
npm install && npm start
```

Open http://localhost:3000 for the Vue course catalog. The port comes from `process.env.PORT` (default **3000**): `PORT=4000 npm start`. Run the automated checks with `npm test`.

Milestone 2 keeps courses **in memory**: changes are lost when the server restarts (Milestone 3 moves them into MongoDB).

## Front end (Vue 3 from CDN)

`public/index.html` loads Vue 3 from `https://unpkg.com/vue@3/dist/vue.global.prod.js`, and `public/app.js` holds the Vue app:

- on mount it calls `GET /api/courses` and stores the result in Vue reactive state; the list is rendered from that state with `v-for`
- the form uses `@submit.prevent` and `fetch` to `POST /api/courses` (or `PUT` when editing), so the page never reloads
- a category filter calls `GET /api/courses?category=...`, and each course has Edit and Delete buttons

## Routes

| Verb | URL | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Vue course catalog page (`public/index.html`) | 200 HTML | |
| GET | `/api/overview` | JSON overview, route list, disclaimer | 200 | |
| GET | `/about` | About CourtOrdered.me | 200 | |
| GET | `/health` | Health check | 200 | |
| GET | `/api/courses` | List courses (optional `?category=`, case-insensitive) | 200 | |
| GET | `/api/courses/:id` | One course | 200 | 404 `{ "error": "Course not found" }` |
| POST | `/api/courses` | Create a course (JSON or form body) | **201** + new course | 400 if no title |
| PUT | `/api/courses/:id` | Update a course | 200 + updated course | 404 |
| DELETE | `/api/courses/:id` | Delete a course | **204** empty body | 404 |
| POST | `/api/course-inquiries` | Milestone 1 echo route | 200 | |

Unknown routes return a JSON 404 `{ "error": "Not found", ... }`. A malformed JSON body returns 400 `{ "error": "Malformed JSON body" }`.

## Middleware order (app.js)

1. **Request logger** (`middleware/logger.js`) — first, so every request is logged with method, URL, status, and time.
2. **Body parsers** (`express.json()`, `express.urlencoded()`) — before routes, so routes can read `req.body`.
3. **Static files** (`express.static("public")`) — serves the Vue page, `app.js`, and `styles.css`.
4. **Routes** — `routes/pages.js`, `routes/courses.js` (mounted with `app.use('/api/courses', coursesRouter)`), `routes/inquiries.js`.
5. **404 handler** (`middleware/notFound.js`) — only reached when nothing matched.
6. **Error handler** (`middleware/errorHandler.js`) — four arguments; 400 for malformed JSON, 500 for anything unexpected.

## Example curl commands

```bash
curl -i http://localhost:3000/api/courses
curl -i -X POST http://localhost:3000/api/courses   -H "Content-Type: application/json"   -d '{"title":"Test Course","category":"Testing","hours":3,"summary":"Temporary test course."}'
curl -i -X PUT http://localhost:3000/api/courses/6   -H "Content-Type: application/json"   -d '{"title":"Test Course (edited)","hours":5}'
curl -i -X DELETE http://localhost:3000/api/courses/6     # 204
curl -i http://localhost:3000/api/courses/6               # 404
```

## Project layout

```
server.js                  starts the server (PORT from env, default 3000)
app.js                     builds the app: middleware in order, routers, 404, error handler
middleware/logger.js       request logger
middleware/notFound.js     JSON 404 handler
middleware/errorHandler.js 4-argument error handler (400 malformed JSON, 500 otherwise)
routes/pages.js            /about, /health, /api/overview
routes/courses.js          REST API for /api/courses
routes/inquiries.js        POST /api/course-inquiries (Milestone 1 echo)
data/courses.js            5 starter courses, in memory
public/                    Vue front end (index.html, app.js, styles.css)
test/                      npm test: Milestone 1 + Milestone 2 checks
```

## Coming next

- **M3:** move `courses` into MongoDB, validation (400 errors), config in `.env`, seed script.
- **M4:** register/login, sessions, logout, member/admin roles enforced on the server (401/403), hygiene pass, reflection. Planned demo accounts: `student@courtordered.me` (member) and `admin@courtordered.me` (admin).

## Secrets

No secrets in the repo: local settings go in `.env` (ignored by git); `.env.example` documents them with safe placeholder values.
