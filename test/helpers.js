// Shared test helpers: start the real server on a test port and talk to it over HTTP.
const { spawn } = require("node:child_process");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

// Start "node server.js" with the given port (plus any extra env vars).
// Collects everything the server prints, so tests can check the request logger.
async function startServer(port, extraEnv = {}) {
  const child = spawn("node", ["server.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), ...extraEnv },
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

module.exports = { startServer, createClient, ROOT };
