// Builds the Express app. Kept separate from server.js so tests (and later milestones)
// can load the app without opening a port.
const express = require("express");
const pagesRouter = require("./routes/pages");
const coursesRouter = require("./routes/courses");

const app = express();

// 1) Body parsers run FIRST, so every route below can read req.body.
app.use(express.json());                         // Content-Type: application/json
app.use(express.urlencoded({ extended: true })); // Content-Type: application/x-www-form-urlencoded (HTML forms)

// 2) Routes. Page routes at the root, collection routes under /api.
app.use("/", pagesRouter);
app.use("/api", coursesRouter);

// 3) 404 handler: only reached when no route above matched (any method: GET, POST, ...).
app.use((req, res) => {
  res.status(404).json({ error: "Not found", method: req.method, path: req.path });
});

// 4) Error handler: has FOUR arguments, which is how Express recognizes error middleware.
//    Catches problems such as malformed JSON so the server answers cleanly instead of crashing.
//    Express 5 also forwards unexpected errors from routes here automatically.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body" });
  }
  console.error(err);
  res.status(err.status || 500).json({ error: "Something went wrong on the server" });
});

module.exports = app;
