// Routes for the main collection: courses.
// Milestone 1 is read-only, plus one POST that just echoes what it received.
// Routes live in their own router file, which app.js mounts with app.use("/api", ...).
const express = require("express");
const courses = require("../data/courses");
const router = express.Router();

// GET /api/courses - list all courses. Optional filter: ?category=Parenting (case-insensitive)
router.get("/courses", (req, res) => {
  const { category } = req.query;
  const list = category
    ? courses.filter((c) => c.category.toLowerCase() === String(category).trim().toLowerCase())
    : courses;
  res.json(list);
});

// GET /api/courses/:id - one course, or a JSON 404 if no course has that id
router.get("/courses/:id", (req, res) => {
  const course = courses.find((c) => c.id === Number(req.params.id));
  if (!course) {
    return res.status(404).json({ error: "Course not found" });
  }
  res.json(course);
});

// POST /api/course-inquiries - a visitor asks about a course.
// Accepts a JSON body or an HTML form body (both are parsed before this route runs).
// Nothing is stored yet; we answer with exactly what we received.
// Please don't send private case details: this is a learning project.
router.post("/course-inquiries", (req, res) => {
  const body = req.body || {}; // req.body is undefined when no body was sent
  res.status(200).json({
    message: "Thanks! Your course inquiry was received (not stored yet).",
    received: body
  });
});

module.exports = router;
