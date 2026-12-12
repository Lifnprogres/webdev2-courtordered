// POST /api/course-inquiries - a visitor asks about a course (kept from Milestone 1).
// Accepts a JSON body or an HTML form body (both are parsed in app.js before this runs).
// Nothing is stored; we answer with exactly what we received.
const express = require("express");
const router = express.Router();

router.post("/", (req, res) => {
  const body = req.body || {}; // req.body is undefined when no body was sent
  res.status(200).json({
    message: "Thanks! Your course inquiry was received (not stored yet).",
    received: body
  });
});

module.exports = router;
