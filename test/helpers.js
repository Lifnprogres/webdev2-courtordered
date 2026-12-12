// Shared test helpers: start the real server on a test port and talk to it over HTTP.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { MongoClient } = require("mongodb");
const { seed } = require("../scripts/seed");

const ROOT = path.join(__dirname, "..");

// Tests use their OWN database so they never touch your dev data.
const TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/courtordered_webdev2_test";

// Wipe the test database and load the starter data, so every test file starts clean.
async function resetTestDb() {
  const client = new MongoClient(TEST_MONGODB_URI);
  await client.connect();
  try {
    const db = client.db();
    // Safety check: refuse to wipe anything that is not clearly a test database.
    if (!db.databaseName.endsWith("_test")) throw new Error("Refusing to reset non-test DB " + db.databaseName);
    await db.dropDatabase();
  } finally {
    await client.close();
  }
  return seed(TEST_MONGODB_URI);
}

// Start "node server.js" with the given port (plus any extra env vars).
// Collects everything the server prints, so tests can check the request logger.
// The database is reset and seeded first, and the server is pointed at the test DB.
async function startServer(port, extraEnv = {}) {
  await resetTestDb();
  const child = spawn("node", ["server.js"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      MONGODB_URI: TEST_MONGODB_URI,
      // a throwaway secret for test runs only (real values live in .env)
      SESSION_SECRET: process.env.SESSION_SECRET || "test-only-session-secret",
      ...extraEnv
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  const output = { text: "" };
  child.stdout.on("data", (d) => { output.text += d; });
  child.stderr.on("data", (d) => { output.text += d; });

  const base = "http://localhost:" + port;
  // Poll /health until the server answers (give up after ~10 seconds).
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(base + "/health");
      if (res.ok) return { base, output, stop: () => child.kill() };
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("server did not start at " + base + "\n" + output.text);
}

// Tiny HTTP client that remembers the session cookie between calls (used once logins exist).
function createClient(base) {
  let cookie = "";
  async function call(method, url, body, headers = {}) {
    const opts = { method, headers: { ...headers } };
    if (cookie) opts.headers.Cookie = cookie;
    if (body !== undefined) {
      opts.headers["Content-Type"] = opts.headers["Content-Type"] || "application/json";
      opts.body = typeof body === "string" ? body : JSON.stringify(body);
    }
    const res = await fetch(base + url, opts);
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    return res;
  }
  return {
    get: (url, h) => call("GET", url, undefined, h),
    post: (url, body, h) => call("POST", url, body, h),
    put: (url, body, h) => call("PUT", url, body, h),
    del: (url, h) => call("DELETE", url, undefined, h),
    getCookie: () => cookie,
    setCookie: (c) => { cookie = c; }
  };
}

// Sign a client in as one of the seeded demo accounts ("member" or "admin").
async function loginAs(client, role) {
  const { DEMO_ACCOUNTS } = require("../scripts/seed");
  const account = DEMO_ACCOUNTS.find((a) => a.role === role);
  const res = await client.post("/api/auth/login", { email: account.email, password: account.password });
  if (res.status !== 200) throw new Error("demo login failed for " + role + ": " + res.status);
  return account;
}

module.exports = { loginAs, startServer, createClient, resetTestDb, TEST_MONGODB_URI, ROOT };
