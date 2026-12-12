# CourtOrdered.me — WebDev 2 Project (Milestone 3)

**Theme and main collection:** CourtOrdered.me is a veteran-owned company offering $1/hr self-paced online court-ordered courses such as Anger Management, Parenting, Co-Parenting, Substance Abuse Education, and Impulse Control & Decision Making. The one main collection is **courses**, now stored in **MongoDB**. Each course document has `_id` (ObjectId), `title`, `category`, `hours`, `priceUsd` (always `hours * 1`, computed by the server), `format`, `summary`, `certificateIncluded`, `createdAt`, and `updatedAt`.

> **House Rules:** CourtOrdered.me courses are informational and educational only and are not legal, medical, or clinical advice. We do not guarantee court acceptance: each court, judge, or probation officer decides whether to accept a course, so please confirm acceptance with your court before enrolling. If a court rejects your certificate, you can request a full refund by uploading the rejection through the portal.

## Setup (step by step)

You need **Node.js 20+** and **MongoDB** running locally.

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start MongoDB** (any local install works; it must listen on `127.0.0.1:27017`).
   - With a system install: `sudo systemctl start mongod` (or `brew services start mongodb-community` on macOS)
   - With the MongoDB tarball: `mongod --dbpath ~/mongodb-data --bind_ip 127.0.0.1 --port 27017 --fork --logpath ~/mongodb-data/mongod.log`
3. **Create your local config** (`.env` is git-ignored, so each machine makes its own)
   ```bash
   cp .env.example .env
   ```
   `.env` holds `PORT=3000` and `MONGODB_URI=mongodb://127.0.0.1:27017/courtordered_webdev2`.
4. **Load the starter courses**
   ```bash
   npm run seed
   ```
   Prints `Seed complete: 5 inserted ...`. Running it again is safe: starter courses are matched by title and updated, never duplicated, and courses you added are left alone.
5. **Start the app**
   ```bash
   npm start
   ```
   Open http://localhost:3000 — the Vue catalog shows the 5 seeded courses from MongoDB.
6. **Run the tests** (optional)
   ```bash
   npm test
   ```
   Tests use a separate database, `courtordered_webdev2_test`, which they wipe and re-seed, so your dev data is never touched.

## Validation and safe queries

- **Whitelisted fields only:** the API builds every document from `title`, `category`, `hours`, and `summary` after checking their types (`models/courseValidation.js`). Extra fields such as `priceUsd`, `_id`, or `$where` are ignored, and objects like `{ "$gt": "" }` fail the string check, so request bodies can never inject query operators.
- **Required fields (POST and PUT):** `title`, `category`, `summary` must be non-empty strings; `hours` must be a positive number (a JSON number, not a string). Otherwise the API answers **400**:
  ```json
  { "error": "Validation failed", "details": ["hours is required and must be a positive number"] }
  ```
- **Ids:** `:id` must be a 24-character hex ObjectId; anything else, or an id that does not exist, gets **404** `{ "error": "Course not found" }`.
- **Category filter:** `?category=` is only used when it is a plain string, and is matched case-insensitively with a MongoDB collation (no regex built from user input).

## Routes

| Verb | URL | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Vue course catalog page | 200 HTML | |
| GET | `/api/overview` | JSON overview, route list, disclaimer | 200 | |
| GET | `/about` | About CourtOrdered.me | 200 | |
| GET | `/health` | Health check | 200 | |
| GET | `/api/courses` | List courses (optional `?category=`) | 200 | |
| GET | `/api/courses/:id` | One course | 200 | 404 |
| POST | `/api/courses` | Create a course | **201** + saved course | 400 validation |
| PUT | `/api/courses/:id` | Update a course (all required fields) | 200 + updated course | 400, 404 |
| DELETE | `/api/courses/:id` | Delete a course | **204** empty body | 404 |
| POST | `/api/course-inquiries` | Milestone 1 echo route | 200 | |

Unknown routes return JSON 404; malformed JSON returns 400 `{ "error": "Malformed JSON body" }`; unexpected server/database errors return a generic 500.

## Middleware order (app.js)

1. Request logger (`middleware/logger.js`) 2. Body parsers 3. Static files (`public/`) 4. Routes (`app.use('/api/courses', coursesRouter)`) 5. 404 handler (`middleware/notFound.js`) 6. 4-argument error handler (`middleware/errorHandler.js`).

## Example curl commands

```bash
curl -i http://localhost:3000/api/courses
curl -i -X POST http://localhost:3000/api/courses -H "Content-Type: application/json" \
  -d '{"title":"Test Course","category":"Testing","hours":3,"summary":"Temporary test course."}'
curl -i -X POST http://localhost:3000/api/courses -H "Content-Type: application/json" \
  -d '{"title":"","hours":"3"}'                                  # 400 with details
curl -i http://localhost:3000/api/courses/not-an-id                 # 404
```

## Project layout

```
server.js                    loads .env, connects to MongoDB, then starts listening
app.js                       middleware in order, routers, 404, error handler
db/mongo.js                  one shared MongoDB connection (URI from MONGODB_URI)
models/courseValidation.js   field validation + whitelist, ObjectId check, priceUsd = hours * 1
routes/courses.js            REST API for /api/courses (MongoDB)
routes/pages.js              /about, /health, /api/overview
routes/inquiries.js          POST /api/course-inquiries
middleware/                  logger, notFound, errorHandler
scripts/seed.js              idempotent seed of the 5 starter courses (npm run seed)
public/                      Vue 3 front end (index.html, app.js, styles.css)
test/                        npm test: Milestone 1-3 checks against courtordered_webdev2_test
.env.example                 safe placeholder config (copy to .env)
```

## Coming next

- **M4:** register/login with salted password hashes, session cookie, logout, member/admin roles enforced on the server (401/403), hygiene pass, reflection. Planned demo accounts: `student@courtordered.me` (member) and `admin@courtordered.me` (admin).

## Secrets

`PORT` and `MONGODB_URI` come from environment variables. Local values live in `.env`, which is git-ignored; `.env.example` documents them with safe placeholders. No connection strings with credentials are committed.
