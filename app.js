// Builds the Express app. server.js requires this file only after MongoDB is
// connected, because the session store below reuses that connection.
//
// MIDDLEWARE ORDER MATTERS. Express runs app.use()/routes top to bottom for every
// request, so the order below is deliberate:
//   1. request logger      - first, so it sees (and times) every request
//   2. body parsers        - before routes, so routes can read req.body
//   3. static files        - serves public/ (index.html is the Vue page at GET /)
//   4. sessions            - after static (no session lookup for CSS/JS files), before routes
//   5. page, auth + API routes
//   6. 404 handler         - only reached when nothing above answered
//   7. error handler       - 4 arguments; catches errors from anything above
const path = require("node:path");
const express = require("express");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");

const db = require("./db/mongo");
const logger = require("./middleware/logger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const pagesRouter = require("./routes/pages");
const authRouter = require("./routes/auth");
const coursesRouter = require("./routes/courses");
const inquiriesRouter = require("./routes/inquiries");

const app = express();
const isProduction = process.env.NODE_ENV === "production";
if (isProduction) app.set("trust proxy", 1); // needed for secure cookies behind a host's proxy

// 1) Request logger
app.use(logger);

// 2) Body parsers: JSON bodies and HTML form (URL-encoded) bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3) Static files from public/ (GET / -> public/index.html)
app.use(express.static(path.join(__dirname, "public")));

// 4) Sessions. The session DATA (userId, role) is stored server-side in MongoDB's
//    "sessions" collection. The browser only gets a cookie holding the signed session ID.
app.use(session({
  name: "co.sid",                        // custom cookie name (does not reveal the framework)
  secret: process.env.SESSION_SECRET,    // signs the cookie; lives only in .env
  resave: false,                         // don't re-save unchanged sessions
  saveUninitialized: false,              // no cookie until someone actually signs in
  store: MongoStore.create({
    client: db.getClient(),              // reuse the app's MongoDB connection
    collectionName: "sessions",
    ttl: 60 * 60 * 2                     // sessions expire after 2 hours
  }),
  cookie: {
    httpOnly: true,                      // page JavaScript cannot read the cookie
    sameSite: "lax",                     // not sent on cross-site POSTs (CSRF protection)
    secure: isProduction,                // HTTPS-only when deployed
    maxAge: 1000 * 60 * 60 * 2           // 2 hours, matches the store ttl
  }
}));

// 5) Routes
app.use("/", pagesRouter);                 // /about, /health, /api/overview
app.use("/api/auth", authRouter);          // register, login, logout, me
app.use("/api/courses", coursesRouter);    // REST API for the main collection
app.use("/api/course-inquiries", inquiriesRouter); // Milestone 1 echo POST

// 6) 404 handler (no route matched)
app.use(notFound);

// 7) Error-handling middleware (must be last, must have 4 arguments)
app.use(errorHandler);

module.exports = app;
