// Milestone 3 checks: MongoDB persistence, safe ids, 400 validation, .env config, seed script.
// Uses the separate test database courtordered_webdev2_test (see test/helpers.js).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");
const { MongoClient, ObjectId } = require("mongodb");
const { startServer, createClient, loginAs, TEST_MONGODB_URI, ROOT } = require("./helpers");
const { seed } = require("../scripts/seed");

let srv, base, api, mongo, coursesCol;
before(async () => {
  srv = await startServer(3459);
  base = srv.base;
  api = createClient(base);
  await loginAs(api, "admin"); // since Milestone 4, changing courses requires the admin role
  // Direct DB connection so we can prove data really lives in MongoDB.
  mongo = new MongoClient(TEST_MONGODB_URI);
  await mongo.connect();
  coursesCol = mongo.db().collection("courses");
});
after(async () => { if (srv) srv.stop(); if (mongo) await mongo.close(); });

const valid = { title: "Mongo Test Course", category: "Testing", hours: 2, summary: "Temporary course for tests." };

test("M3: seeded starter courses come from MongoDB with ObjectId _id", async () => {
  const list = await (await api.get("/api/courses")).json();
  assert.equal(list.length, 5);
  assert.equal(await coursesCol.countDocuments(), 5);
  for (const c of list) {
    assert.match(c._id, /^[a-f0-9]{24}$/);
    assert.equal(c.priceUsd, c.hours);
  }
  assert.deepEqual(list.map((c) => c.title), ["Anger Management", "Parenting", "Co-Parenting", "Substance Abuse Education", "Impulse Control & Decision Making"]);
});

test("M3: create, read, update, delete all persist in MongoDB", async () => {
  // CREATE -> really inserted
  const res = await api.post("/api/courses", { ...valid, priceUsd: 999, extra: "ignored" });
  assert.equal(res.status, 201);
  const created = await res.json();
  const _id = new ObjectId(created._id);
  let doc = await coursesCol.findOne({ _id });
  assert.equal(doc.title, valid.title);
  assert.equal(doc.priceUsd, 2, "server computes priceUsd = hours * 1 and ignores client price");
  assert.equal(doc.extra, undefined, "non-whitelisted fields are not stored");

  // READ ONE
  const one = await api.get("/api/courses/" + created._id);
  assert.equal(one.status, 200);
  assert.equal((await one.json()).title, valid.title);

  // UPDATE -> really changed in the DB
  const put = await api.put("/api/courses/" + created._id, { ...valid, title: "Mongo Test Course v2", hours: 6 });
  assert.equal(put.status, 200);
  assert.equal((await put.json()).priceUsd, 6);
  doc = await coursesCol.findOne({ _id });
  assert.equal(doc.title, "Mongo Test Course v2");
  assert.equal(doc.hours, 6);

  // DELETE -> really removed
  const del = await api.del("/api/courses/" + created._id);
  assert.equal(del.status, 204);
  assert.equal(await coursesCol.findOne({ _id }), null);
});

test("M3: invalid or missing ObjectId -> 404 JSON on GET/PUT/DELETE", async () => {
  const missing = new ObjectId().toHexString();
  for (const id of ["123", "not-an-id", "aaaaaaaaaaaa", missing]) {
    for (const res of [
      await api.get("/api/courses/" + id),
      await api.put("/api/courses/" + id, valid),
      await api.del("/api/courses/" + id)
    ]) {
      assert.equal(res.status, 404, "id " + id);
      assert.deepEqual(await res.json(), { error: "Course not found" });
    }
  }
});

test("M3: missing / wrong-typed fields -> 400 JSON with useful details (POST and PUT)", async () => {
  const cases = [
    [{}, 4],
    [{ ...valid, title: "" }, 1],
    [{ ...valid, title: "   " }, 1],
    [{ ...valid, title: 42 }, 1],
    [{ ...valid, category: ["x"] }, 1],
    [{ ...valid, hours: "8" }, 1],
    [{ ...valid, hours: -1 }, 1],
    [{ ...valid, hours: 0 }, 1],
    [{ ...valid, summary: null }, 1],
    [{ ...valid, title: { $gt: "" } }, 1]
  ];
  const before = await coursesCol.countDocuments();
  for (const [body, n] of cases) {
    const res = await api.post("/api/courses", body);
    assert.equal(res.status, 400, JSON.stringify(body));
    const err = await res.json();
    assert.equal(err.error, "Validation failed");
    assert.ok(Array.isArray(err.details) && err.details.length === n, JSON.stringify(err));
  }
  assert.equal(await coursesCol.countDocuments(), before, "nothing saved by bad POSTs");

  // PUT on a real course with a bad body -> 400, and the course is unchanged
  const target = (await (await api.get("/api/courses")).json())[0];
  const res = await api.put("/api/courses/" + target._id, { title: "Only a title" });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).details.length >= 1);
  const still = await coursesCol.findOne({ _id: new ObjectId(target._id) });
  assert.equal(still.title, target.title);
});

test("M3: query-injection attempts on ?category= are ignored safely", async () => {
  const res = await fetch(base + "/api/courses?category[$ne]=x");
  assert.equal(res.status, 200);
  const list = await res.json();
  assert.ok(Array.isArray(list));
  const parenting = await (await fetch(base + "/api/courses?category=PARENTING")).json();
  assert.equal(parenting.length, 1);
});

test("M3: seed script is idempotent (no duplicates when run again)", async () => {
  const r1 = await seed(TEST_MONGODB_URI);
  const r2 = await seed(TEST_MONGODB_URI);
  assert.equal(r1.inserted, 0);
  assert.equal(r2.inserted, 0);
  assert.equal(r2.updated, 5);
  for (const title of ["Anger Management", "Parenting", "Co-Parenting", "Substance Abuse Education", "Impulse Control & Decision Making"]) {
    assert.equal(await coursesCol.countDocuments({ title }), 1, "exactly one " + title);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.scripts.seed, "node scripts/seed.js");
});

test("M3: config from env; .env git-ignored; .env.example has safe placeholders only", () => {
  const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n");
  assert.ok(!tracked.includes(".env"), ".env must never be tracked");
  assert.ok(execSync("git check-ignore .env", { cwd: ROOT, encoding: "utf8" }).trim() === ".env");
  const example = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  assert.match(example, /^PORT=3000$/m);
  assert.match(example, /^MONGODB_URI=mongodb:\/\/127\.0\.0\.1:27017\/courtordered_webdev2$/m);
  assert.doesNotMatch(example, /mongodb(\+srv)?:\/\/[^\s@/]+:[^\s@/]+@/, "no credentials in .env.example");
  const server = fs.readFileSync(path.join(ROOT, "server.js"), "utf8");
  assert.match(server, /process\.env\.PORT/);
  assert.match(server, /process\.env\.MONGODB_URI/);
  // no hard-coded connection strings anywhere in tracked source files
  const src = tracked.filter((f) => /\.(js|json|html)$/.test(f) && !f.startsWith("test/") && f !== "package-lock.json");
  for (const f of src) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), "utf8"), /mongodb(\+srv)?:\/\//, "hard-coded URI in " + f);
  }
});
