// Routes about the site itself: overview, about, and a health check.
// GET / is now the Vue front-end page, served from public/index.html by the
// static middleware in app.js, so the JSON overview moved to GET /api/overview.
const express = require("express");
const router = express.Router();

// House Rules disclaimer, shown on the overview and about routes (and in the README).
const DISCLAIMER =
  "CourtOrdered.me courses are informational and educational only and are not legal, medical, or clinical advice. " +
  "We do not guarantee court acceptance: each court, judge, or probation officer decides whether to accept a course, " +
  "so please confirm acceptance with your court before enrolling. " +
  "If a court rejects your certificate, you can request a full refund by uploading the rejection through the portal.";

// GET /api/overview - welcome message, a map of the available routes, and the disclaimer
router.get("/api/overview", (req, res) => {
  res.json({
    site: "CourtOrdered.me",
    message:
      "Welcome to CourtOrdered.me: $1/hr self-paced online court-ordered courses. Veteran-owned.",
    mainCollection: "courses",
    routes: [
      "GET /  (Vue front-end page)",
      "GET /about",
      "GET /health",
      "GET /api/overview",
      "GET /api/courses",
      "GET /api/courses/:id",
      "POST /api/courses  (admin)",
      "PUT /api/courses/:id  (admin)",
      "DELETE /api/courses/:id  (admin)",
      "POST /api/auth/register",
      "POST /api/auth/login",
      "POST /api/auth/logout",
      "GET /api/auth/me",
      "POST /api/course-inquiries"
    ],
    disclaimer: DISCLAIMER
  });
});

// GET /about - what CourtOrdered.me is and the one main collection this app stores
router.get("/about", (req, res) => {
  res.json({
    site: "CourtOrdered.me",
    about:
      "CourtOrdered.me offers $1/hr self-paced online courses such as Anger Management, Parenting, " +
      "Co-Parenting, and Substance Abuse Education. The company is veteran-owned. " +
      "A certificate is included with each course, and if a court rejects a certificate, " +
      "a full refund is available by uploading the rejection through the portal.",
    pricing: "$1 per hour (priceUsd = hours x 1)",
    veteranOwned: true,
    refundPolicy: "Full refund if a court rejects your certificate, requested by uploading the rejection through the portal.",
    mainCollection: "courses",
    disclaimer: DISCLAIMER
  });
});

// GET /health - lets us (and later a host) check that the server is up
router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

module.exports = router;
