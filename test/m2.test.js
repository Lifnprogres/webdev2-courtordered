// Milestone 2 checks: REST API, middleware, router file, Vue front end. Run with: npm test
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");
const { startServer, createClient, loginAs, ROOT } = require("./helpers");

let srv, base, api;
before(async () => {
  srv = await startServer(3458);
  base = srv.base;
  api = createClient(base);
  await loginAs(api, "admin"); // since Milestone 4, changing courses requires the admin role
});
after(() => srv && srv.stop());

const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const idOf = (c) => c.id ?? c._id;

test("M2: full CRUD on /api/courses (201 create, 200 read/update, 204 delete, 404 after)", async () => {
  // CREATE
  const created = await api.post("/api/courses", {
    title: "Test Course", category: "Testing", hours: 3, summary: "A temporary test course."
  });
  assert.equal(created.status, 201);
  const course = await created.json();
  assert.equal(course.title, "Test Course");
  assert.equal(course.priceUsd, 3, "price is $1 per hour, computed by the server");
  const id = idOf(course);
  assert.ok(id);

  // READ ALL + READ ONE
  const all = await (await api.get("/api/courses")).json();
  assert.ok(all.some((c) => idOf(c) === id));
  const one = await api.get("/api/courses/" + id);
  assert.equal(one.status, 200);
  assert.equal((await one.json()).title, "Test Course");

  // category filter finds it
  const filtered = await (await api.get("/api/courses?category=testing")).json();
  assert.equal(filtered.length, 1);

  // UPDATE
  const updated = await api.put("/api/courses/" + id, {
    title: "Test Course (edited)", category: "Testing", hours: 5, summary: "Edited summary."
  });
  assert.equal(updated.status, 200);
  const u = await updated.json();
  assert.equal(u.title, "Test Course (edited)");
  assert.equal(u.priceUsd, 5);

  // DELETE -> 204 with an empty body
  const deleted = await api.del("/api/courses/" + id);
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), "");

  // gone: GET/PUT/DELETE now 404 JSON
  for (const res of [
    await api.get("/api/courses/" + id),
    await api.put("/api/courses/" + id, { title: "x", category: "x", hours: 1, summary: "x" }),
    await api.del("/api/courses/" + id)
  ]) {
    assert.equal(res.status, 404);
    assert.match(res.headers.get("content-type"), /application\/json/);
    assert.deepEqual(await res.json(), { error: "Course not found" });
  }
});

test("M2: GET / serves the static Vue page (Vue 3 from CDN) plus app.js and styles.css", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  const html = await res.text();
  assert.match(html, /https:\/\/unpkg\.com\/vue@3\/dist\/vue\.global\.prod\.js/);
  assert.match(html, /id="app"/);
  assert.match(html, /@submit\.prevent/, "form submit must not reload the page");
  assert.match(html, /v-for="course in courses"/, "list rendered from Vue state");
  const js = await fetch(base + "/app.js");
  assert.equal(js.status, 200);
  const code = await js.text();
  assert.match(code, /createApp/);
  assert.match(code, /fetch\("\/api\/courses"/);
  assert.match(code, /method/);
  assert.equal((await fetch(base + "/styles.css")).status, 200);
});

test("M2: request logger prints method, path, and status", async () => {
  await fetch(base + "/health?logcheck=1");
  await new Promise((r) => setTimeout(r, 100));
  assert.match(srv.output.text, /GET \/health\?logcheck=1 -> 200/);
});

test("M2: malformed JSON -> 400 JSON; server stays up", async () => {
  const res = await fetch(base + "/api/courses", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad json"
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "Malformed JSON body" });
  assert.equal((await fetch(base + "/health")).status, 200);
});

test("M2: unknown routes -> 404 JSON", async () => {
  for (const url of ["/nope", "/api/nope", "/api/courses/1/extra"]) {
    const res = await fetch(base + url);
    assert.equal(res.status, 404);
    assert.match(res.headers.get("content-type"), /application\/json/);
  }
});

test("M2: collection routes live in routes/courses.js; middleware order is logger, parsers, static, routes, 404, error", () => {
  const app = read("app.js");
  assert.match(app, /app\.use\("\/api\/courses", coursesRouter\)/);
  assert.match(read("routes/courses.js"), /express\.Router\(\)/);
  const order = ["app.use(logger)", "app.use(express.json())", "app.use(express.static(", 'app.use("/api/courses"', "app.use(notFound)", "app.use(errorHandler)"];
  let last = -1;
  for (const marker of order) {
    const i = app.indexOf(marker);
    assert.ok(i > last, "middleware out of order at " + marker);
    last = i;
  }
  assert.match(read("middleware/errorHandler.js"), /function errorHandler\(err, req, res, next\)/);
});

test("M2: House Rules copy - no acceptance guarantees, disclaimer present, no legal/medical advice claims", async () => {
  const texts = await Promise.all(["/", "/about", "/api/overview", "/api/courses"].map(async (p) => (await fetch(base + p)).text()));
  const all = texts.join(" ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const s of all.split(/(?<=[.!?])\s+/)) {
    if (/guarantee|accept(ed|ance)|approv/i.test(s)) {
      assert.match(s, /do not guarantee|no guarantee|decides whether to accept|confirm acceptance/i, "unexpected acceptance claim: " + s);
    }
  }
  assert.doesNotMatch(all, /court[- ]approved|will be accepted|100% accept|guaranteed/i);
  assert.match(all, /not legal, medical, or clinical advice/i);
  assert.match(texts[0], /CourtOrdered\.me/);
  assert.doesNotMatch(all, /DisabilityRecon/i);
});

test("M2: hygiene - .env ignored, no .env or node_modules tracked", () => {
  const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n");
  assert.ok(!tracked.includes(".env"), ".env must not be tracked");
  assert.ok(!tracked.some((f) => f.startsWith("node_modules/")), "node_modules must not be tracked");
  const ignore = read(".gitignore");
  assert.match(ignore, /^\.env$/m);
  assert.match(ignore, /^node_modules\/$/m);
});
