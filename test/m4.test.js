// Milestone 4 checks: register/login/logout, salted hashes, session cookie,
// member/admin roles enforced on the server (401 / 403), hygiene.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");
const { MongoClient, ObjectId } = require("mongodb");
const { startServer, createClient, loginAs, TEST_MONGODB_URI, ROOT } = require("./helpers");

let srv, base, mongo, testDb;
before(async () => {
  srv = await startServer(3460);
  base = srv.base;
  mongo = new MongoClient(TEST_MONGODB_URI);
  await mongo.connect();
  testDb = mongo.db();
});
after(async () => { if (srv) srv.stop(); if (mongo) await mongo.close(); });

const newCourse = { title: "Role Test Course", category: "Testing", hours: 2, summary: "Temporary course for role tests." };
const firstCourseId = async () => (await (await fetch(base + "/api/courses")).json())[0]._id;

test("M4: register -> 201, salted bcrypt hash stored (not plain text), role forced to member", async () => {
  const api = createClient(base);
  const password = "a-new-member-pass";
  const res = await api.post("/api/auth/register", { email: "New.Member@Example.com", password, role: "admin" });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.deepEqual(Object.keys(body.user).sort(), ["email", "id", "role"]);
  assert.equal(body.user.role, "member", "client-supplied role must be ignored");
  assert.equal(body.user.email, "new.member@example.com");
  assert.doesNotMatch(JSON.stringify(body), /passwordHash|a-new-member-pass/);

  const doc = await testDb.collection("users").findOne({ email: "new.member@example.com" });
  assert.match(doc.passwordHash, /^\$2[ab]\$\d{2}\$.{53}$/, "bcrypt salted hash");
  assert.notEqual(doc.passwordHash, password);
  assert.equal(doc.password, undefined, "no plain-text password field");
  assert.equal(doc.role, "member");

  // signed in right away
  assert.equal((await api.get("/api/auth/me")).status, 200);
  // same email again -> 409
  assert.equal((await createClient(base).post("/api/auth/register", { email: "new.member@example.com", password })).status, 409);
});

test("M4: same password hashes differently each time (unique salts)", async () => {
  const pw = "same-password-123";
  await createClient(base).post("/api/auth/register", { email: "salt1@example.com", password: pw });
  await createClient(base).post("/api/auth/register", { email: "salt2@example.com", password: pw });
  const [a, b] = await Promise.all(["salt1@example.com", "salt2@example.com"].map((email) => testDb.collection("users").findOne({ email })));
  assert.notEqual(a.passwordHash, b.passwordHash);
});

test("M4: register/login reject bad input with 400 JSON (incl. injection objects)", async () => {
  const api = createClient(base);
  for (const body of [{}, { email: "not-an-email", password: "longenough1" }, { email: "x@example.com", password: "short" },
    { email: "x@example.com", password: 12345678 }, { email: { $ne: null }, password: "longenough1" }]) {
    const res = await api.post("/api/auth/register", body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal((await res.json()).error, "Validation failed");
  }
  for (const body of [{}, { email: { $ne: null }, password: { $ne: null } }]) {
    const res = await api.post("/api/auth/login", body);
    assert.equal(res.status, 400);
  }
});

test("M4: login with wrong password or unknown email -> 401 with the same message", async () => {
  const a = await createClient(base).post("/api/auth/login", { email: "student@courtordered.me", password: "wrong-password!" });
  const b = await createClient(base).post("/api/auth/login", { email: "nobody@courtordered.me", password: "wrong-password!" });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.deepEqual(await a.json(), await b.json());
});

test("M4: login -> HttpOnly, SameSite=Lax co.sid cookie holding only the session id; data stays server-side", async () => {
  const api = createClient(base);
  const account = await loginAs(api, "member");
  const res = await api.get("/api/auth/me");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).user.email, account.email);

  // Log in again with raw fetch to inspect the Set-Cookie header itself.
  const raw = await fetch(base + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: account.email, password: account.password })
  });
  const setCookie = raw.headers.get("set-cookie");
  assert.match(setCookie, /^co\.sid=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Path=\//);
  assert.doesNotMatch(setCookie, /;\s*Secure/i, "not Secure in development (http://localhost)");
  const value = decodeURIComponent(setCookie.split(";")[0].slice("co.sid=".length));
  assert.match(value, /^s:[\w-]+\.[\w+/=-]+$/, "signed session id only");
  assert.doesNotMatch(value, /student|member|admin|@/i);

  // The session document in MongoDB holds userId + role.
  const sid = value.slice(2, value.indexOf("."));
  const sessionDoc = await testDb.collection("sessions").findOne({ _id: sid });
  assert.ok(sessionDoc, "session stored in MongoDB");
  const data = typeof sessionDoc.session === "string" ? JSON.parse(sessionDoc.session) : sessionDoc.session;
  assert.equal(data.role, "member");
  assert.ok(ObjectId.isValid(data.userId));
});

test("M4: login regenerates the session id (no session fixation)", async () => {
  const api = createClient(base);
  await loginAs(api, "member");
  const first = api.getCookie();
  await loginAs(api, "member");
  assert.notEqual(api.getCookie(), first);
});

test("M4: logout destroys the session in MongoDB and replaying the old cookie gets 401", async () => {
  const api = createClient(base);
  await loginAs(api, "admin");
  const oldCookie = api.getCookie();
  const sid = decodeURIComponent(oldCookie.split("=")[1]).slice(2).split(".")[0];
  assert.ok(await testDb.collection("sessions").findOne({ _id: sid }));

  const res = await fetch(base + "/api/auth/logout", { method: "POST", headers: { Cookie: oldCookie } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /co\.sid=;.*Expires=Thu, 01 Jan 1970/i, "cookie cleared");
  assert.equal(await testDb.collection("sessions").findOne({ _id: sid }), null, "session removed from store");

  // replay the OLD cookie
  const me = await fetch(base + "/api/auth/me", { headers: { Cookie: oldCookie } });
  assert.equal(me.status, 401);
  const post = await fetch(base + "/api/courses", {
    method: "POST", headers: { Cookie: oldCookie, "Content-Type": "application/json" }, body: JSON.stringify(newCourse)
  });
  assert.equal(post.status, 401);
});

test("M4: GET /api/auth/me signed out -> 401; public pages and course reads work signed out", async () => {
  assert.equal((await fetch(base + "/api/auth/me")).status, 401);
  for (const p of ["/", "/about", "/health", "/api/overview", "/api/courses"]) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  assert.equal((await fetch(base + "/api/courses/" + (await firstCourseId()))).status, 200);
});

test("M4: signed out POST/PUT/DELETE /api/courses -> 401 JSON", async () => {
  const api = createClient(base);
  const id = await firstCourseId();
  for (const res of [await api.post("/api/courses", newCourse), await api.put("/api/courses/" + id, newCourse), await api.del("/api/courses/" + id)]) {
    assert.equal(res.status, 401);
    assert.match((await res.json()).error, /unauthorized/i);
  }
});

test("M4: member (student@courtordered.me) POST/PUT/DELETE -> 403 JSON and nothing changes", async () => {
  const api = createClient(base);
  await loginAs(api, "member");
  const id = await firstCourseId();
  const count = await testDb.collection("courses").countDocuments();
  const before = await testDb.collection("courses").findOne({ _id: new ObjectId(id) });
  for (const res of [await api.post("/api/courses", newCourse), await api.put("/api/courses/" + id, newCourse), await api.del("/api/courses/" + id)]) {
    assert.equal(res.status, 403);
    assert.match((await res.json()).error, /forbidden/i);
  }
  assert.equal(await testDb.collection("courses").countDocuments(), count);
  assert.deepEqual(await testDb.collection("courses").findOne({ _id: new ObjectId(id) }), before);
});

test("M4: admin (admin@courtordered.me) POST 201, PUT 200, DELETE 204; validation still 400", async () => {
  const api = createClient(base);
  await loginAs(api, "admin");
  const created = await api.post("/api/courses", newCourse);
  assert.equal(created.status, 201);
  const { _id } = await created.json();
  const updated = await api.put("/api/courses/" + _id, { ...newCourse, hours: 3 });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).priceUsd, 3);
  const bad = await api.post("/api/courses", { title: "", hours: "3" });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, "Validation failed");
  const deleted = await api.del("/api/courses/" + _id);
  assert.equal(deleted.status, 204);
  assert.equal((await api.get("/api/courses/" + _id)).status, 404);
});

test("M4: production mode marks the cookie Secure (behind an HTTPS proxy)", async () => {
  const prod = await startServer(3461, { NODE_ENV: "production" });
  try {
    const { DEMO_ACCOUNTS } = require("../scripts/seed");
    const acct = DEMO_ACCOUNTS[0];
    const res = await fetch(prod.base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-Proto": "https" },
      body: JSON.stringify({ email: acct.email, password: acct.password })
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie"), /;\s*Secure/i);
  } finally {
    prod.stop();
  }
});

test("M4: hygiene - secrets only in .env, safe .env.example, README has demo accounts + reflection", () => {
  const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  assert.ok(!tracked.includes(".env"));
  assert.ok(!tracked.some((f) => f.startsWith("node_modules/")));
  const example = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  assert.match(example, /^SESSION_SECRET=replace-with-a-random-local-secret$/m);
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.match(app, /secret: process\.env\.SESSION_SECRET/);
  assert.match(app, /httpOnly: true/);
  assert.match(app, /sameSite: "lax"/);
  assert.match(app, /secure: isProduction/);
  // the real local secret from .env (if present) must not appear in any tracked file
  const envPath = path.join(ROOT, ".env");
  if (fs.existsSync(envPath)) {
    const m = fs.readFileSync(envPath, "utf8").match(/^SESSION_SECRET=(.+)$/m);
    if (m && m[1].length >= 16) {
      for (const f of tracked) {
        if (fs.statSync(path.join(ROOT, f)).isFile()) {
          assert.ok(!fs.readFileSync(path.join(ROOT, f), "utf8").includes(m[1]), "session secret leaked into " + f);
        }
      }
    }
  }
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.match(readme, /student@courtordered\.me/);
  assert.match(readme, /admin@courtordered\.me/);
  assert.match(readme, /## Reflection/);
  const reflection = readme.split("## Reflection")[1].split("\n## ")[0];
  assert.ok(reflection.split(/\s+/).length >= 200, "reflection is about half a page");
});
