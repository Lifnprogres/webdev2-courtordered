// Milestone 1 regression checks (still valid after later milestones). Run with: npm test
// Note: since Milestone 2, GET / serves the Vue page, so the JSON overview lives at /api/overview.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startServer } = require("./helpers");

let srv, base;
before(async () => { srv = await startServer(3457); base = srv.base; });
after(() => srv && srv.stop());

// Look up a course id by title, so tests work with numeric ids (M2) and Mongo _ids (M3+).
async function idOf(title) {
  const all = await (await fetch(base + "/api/courses")).json();
  const c = all.find((x) => x.title === title);
  return c.id ?? c._id;
}

test("M1: GET / (home) returns 200", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
});

test("M1: GET /api/overview returns site name, routes, and disclaimer", async () => {
  const res = await fetch(base + "/api/overview");
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.site, "CourtOrdered.me");
  assert.equal(body.mainCollection, "courses");
  assert.ok(Array.isArray(body.routes) && body.routes.length >= 6);
  assert.match(body.disclaimer, /confirm acceptance with your court/i);
});

test("M1: GET /about returns brand details and disclaimer", async () => {
  const body = await (await fetch(base + "/about")).json();
  assert.equal(body.mainCollection, "courses");
  assert.equal(body.veteranOwned, true);
  assert.match(body.about, /\$1\/hr/);
  assert.match(body.refundPolicy, /full refund/i);
});

test("M1: GET /health returns ok", async () => {
  const res = await fetch(base + "/health");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok" });
});

test("M1: GET /api/courses lists the 5 starter courses with $1/hr pricing", async () => {
  const all = await (await fetch(base + "/api/courses")).json();
  const titles = all.map((c) => c.title);
  for (const t of ["Anger Management", "Parenting", "Co-Parenting", "Substance Abuse Education", "Impulse Control & Decision Making"]) {
    assert.ok(titles.includes(t), "missing starter course " + t);
  }
  for (const c of all) {
    assert.equal(c.priceUsd, c.hours * 1);
    assert.equal(c.format, "Self-paced online");
    assert.equal(c.certificateIncluded, true);
  }
});

test("M1: ?category= filter is case-insensitive; unknown category gives []", async () => {
  const lower = await (await fetch(base + "/api/courses?category=co-parenting")).json();
  assert.equal(lower.length, 1);
  assert.equal(lower[0].title, "Co-Parenting");
  assert.deepEqual(await (await fetch(base + "/api/courses?category=Nope")).json(), []);
});

test("M1: GET /api/courses/:id returns one course; unknown id is a JSON 404", async () => {
  const id = await idOf("Co-Parenting");
  const ok = await fetch(base + "/api/courses/" + id);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).title, "Co-Parenting");
  for (const bad of ["999", "abc"]) {
    const res = await fetch(base + "/api/courses/" + bad);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, "Course not found");
  }
});

test("M1: POST /api/course-inquiries echoes JSON, form, and empty bodies", async () => {
  const payload = { name: "Test Student", course: "Anger Management" };
  let res = await fetch(base + "/api/course-inquiries", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
  });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).received, payload);

  res = await fetch(base + "/api/course-inquiries", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "name=Test+Student&course=Parenting"
  });
  assert.deepEqual((await res.json()).received, { name: "Test Student", course: "Parenting" });

  res = await fetch(base + "/api/course-inquiries", { method: "POST" });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).received, {});
});

test("M1: unknown routes return 404 JSON for any method", async () => {
  for (const method of ["GET", "POST", "PUT", "DELETE"]) {
    const res = await fetch(base + "/nope", { method });
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, "Not found");
  }
});
