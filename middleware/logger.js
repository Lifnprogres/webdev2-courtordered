// Request logger middleware.
// Prints one line per request when the response finishes, for example:
//   [2026-12-12T22:10:00.000Z] GET /api/courses -> 200 (3 ms)
// We wait for the "finish" event so we can include the final status code and timing.
function logger(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log("[" + new Date().toISOString() + "] " + req.method + " " + req.originalUrl + " -> " + res.statusCode + " (" + ms + " ms)");
  });
  next(); // hand the request to the next middleware
}

module.exports = logger;
