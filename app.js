// Builds the Express app. Kept separate from server.js so tests can load the
// app without opening a port.
//
// MIDDLEWARE ORDER MATTERS. Express runs app.use()/routes top to bottom for every
// request, so the order below is deliberate:
//   1. request logger      - first, so it sees (and times) every request
//   2. body parsers        - before routes, so routes can read req.body
//   3. static files        - serves public/ (index.html is the Vue page at GET /)
//   4. page + API routes   - our own handlers
//   5. 404 handler         - only reached when nothing above answered
//   6. error handler       - 4 arguments; catches errors from anything above
const path = require("node:path");
const express = require("express");

const logger = require("./middleware/logger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const pagesRouter = require("./routes/pages");
const coursesRouter = require("./routes/courses");
const inquiriesRouter = require("./routes/inquiries");

const app = express();

// 1) Request logger
app.use(logger);

// 2) Body parsers: JSON bodies and HTML form (URL-encoded) bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3) Static files from public/ (GET / -> public/index.html)
app.use(express.static(path.join(__dirname, "public")));

// 4) Routes
app.use("/", pagesRouter);                 // /about, /health, /api/overview
app.use("/api/courses", coursesRouter);    // REST API for the main collection
app.use("/api/course-inquiries", inquiriesRouter); // Milestone 1 echo POST

// 5) 404 handler (no route matched)
app.use(notFound);

// 6) Error-handling middleware (must be last, must have 4 arguments)
app.use(errorHandler);

module.exports = app;
