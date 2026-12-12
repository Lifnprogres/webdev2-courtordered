// Automated Milestone 1 checks. Run with: npm test
// Starts the real server on a spare test port (3457), calls it over HTTP, then stops it.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");

const PORT = 3457;
const base = `http://localhost:${PORT}`;
let server;

// Poll /health until the server answers (or give up after ~5 seconds).
async function waitUp(url) {
  for (let i = 0; i < 50; i++) {
    try { await fetch(url + "/health"); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error("server did not start at " + url);
}

before(async () => {
  server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  await waitUp(base);
});

after(() => { if (server) server.kill(); });

test("GET / returns 200 overview with site name, routes, and disclaimer", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  const body = await res.json();
  assert.equal(body.site, "CourtOrdered.me");
  assert.equal(body.mainCollection, "courses");
  assert.ok(Array.isArray(body.routes) && body.routes.length >= 6);
  assert.match(body.disclaimer, /confirm acceptance with your court/i);
});

test("GET /about returns 200 with brand details and disclaimer", async () => {
  const res = await fetch(base + "/about");
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.mainCollection, "courses");
  assert.equal(body.veteranOwned, true);
  assert.match(body.about, /\$1\/hr/);
  assert.match(body.refundPolicy, /full refund/i);
});

test("GET /health returns ok", async () => {
  const res = await fetch(base + "/health");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok" });
});

test("GET /api/courses lists the 5 starter courses with correct $1/hr pricing", async () => {
  const res = await fetch(base + "/api/courses");
  assert.equal(res.status, 200);
  const all = await res.json();
  assert.deepEqual(all.map((c) => [c.title, c.hours, c.priceUsd]), [
    ["Anger Management", 8, 8],
    ["Parenting", 4, 4],
    ["Co-Parenting", 6, 6],
    ["Substance Abuse Education", 8, 8],
    ["Impulse Control & Decision Making", 4, 4]
  ]);
  for (const c of all) {
    assert.equal(c.priceUsd, c.hours * 1);
    assert.equal(c.format, "Self-paced online");
    assert.equal(c.certificateIncluded, true);
    for (const k of ["id", "title", "category", "hours", "priceUsd", "format", "summary", "certificateIncluded"]) {
      assert.ok(k in c, "missing field " + k);
    }
  }
});

test("GET /api/courses?category= filters (case-insensitive); unknown category gives []", async () => {
  const parenting = await (await fetch(base + "/api/courses?category=Parenting")).json();
  assert.equal(parenting.length, 1);
  assert.equal(parenting[0].title, "Parenting");
  const lower = await (await fetch(base + "/api/courses?category=co-parenting")).json();
  assert.equal(lower.length, 1);
  assert.equal(lower[0].title, "Co-Parenting");
  const none = await fetch(base + "/api/courses?category=Nope");
  assert.equal(none.status, 200);
  assert.deepEqual(await none.json(), []);
});

test("GET /api/courses/:id returns one course; unknown id is a JSON 404", async () => {
  const ok = await fetch(base + "/api/courses/3");
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).title, "Co-Parenting");
  const missing = await fetch(base + "/api/courses/999");
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get("content-type"), /application\/json/);
  assert.match((await missing.json()).error, /not found/i);
  const text = await fetch(base + "/api/courses/abc");
  assert.equal(text.status, 404);
});

test("POST with JSON body echoes what it received", async () => {
  const payload = { name: "Test Student", course: "Anger Management", question: "How long is it?" };
  const res = await fetch(base + "/api/course-inquiries", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
  });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).received, payload);
});

test("POST with URL-encoded form body echoes what it received", async () => {
  const res = await fetch(base + "/api/course-inquiries", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "name=Test+Student&course=Parenting"
  });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).received, { name: "Test Student", course: "Parenting" });
});

test("POST with no body does not crash", async () => {
  const res = await fetch(base + "/api/course-inquiries", { method: "POST" });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).received, {});
});

test("malformed JSON gets a 400 JSON error and the server stays up", async () => {
  const res = await fetch(base + "/api/course-inquiries", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad json"
  });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /malformed/i);
  assert.equal((await fetch(base + "/health")).status, 200);
});

test("unknown GET and POST routes return 404 JSON 'Not found'", async () => {
  for (const method of ["GET", "POST", "PUT", "DELETE"]) {
    const res = await fetch(base + "/nope", { method });
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, "Not found");
  }
  const unknownApi = await fetch(base + "/api/unknown");
  assert.equal(unknownApi.status, 404);
});

test("house rules: guaranteed/acceptance wording only as negations; disclaimers present", async () => {
  const pages = await Promise.all(["/", "/about", "/api/courses"].map(async (p) => (await fetch(base + p)).text()));
  const all = pages.join(" ");
  const sentences = all.split(/(?<=[.!?])\s+/);
  for (const s of sentences) {
    if (/guarantee|accept(ed|ance)|approv/i.test(s)) {
      assert.match(s, /do not guarantee|no guarantee|decides whether to accept|confirm acceptance/i, "unexpected acceptance claim: " + s);
    }
  }
  assert.doesNotMatch(all, /court[- ]approved|will be accepted|100% accept/i);
  assert.match(all, /not legal, medical, or clinical advice/i);
  assert.doesNotMatch(all, /DisabilityRecon/i);
});
