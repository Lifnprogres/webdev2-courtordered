// REST API for the main collection: courses (Milestone 2, in-memory).
// app.js mounts this router with app.use("/api/courses", coursesRouter),
// so "/" here means /api/courses and "/:id" means /api/courses/:id.
const express = require("express");
const { courses, makeCourse, takeNextId } = require("../data/courses");

const router = express.Router();

// Find a course by the :id in the URL. Returns -1 when it does not exist.
function findIndex(idParam) {
  const id = Number(idParam);
  return courses.findIndex((c) => c.id === id);
}

// GET /api/courses - list all courses. Optional filter: ?category=Parenting (case-insensitive)
router.get("/", (req, res) => {
  const { category } = req.query;
  const list = category
    ? courses.filter((c) => c.category.toLowerCase() === String(category).trim().toLowerCase())
    : courses;
  res.json(list);
});

// GET /api/courses/:id - one course, or 404 JSON
router.get("/:id", (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: "Course not found" });
  res.json(courses[i]);
});

// POST /api/courses - create a course. Responds 201 with the new course.
// Only whitelisted fields are read from the body. (Full field validation arrives in Milestone 3.)
router.post("/", (req, res) => {
  const { title, category, hours, summary } = req.body || {};
  if (!title) return res.status(400).json({ error: "title is required" });
  const course = makeCourse(takeNextId(), String(title), String(category || "General"), Number(hours) || 1, String(summary || ""));
  courses.push(course);
  res.status(201).json(course);
});

// PUT /api/courses/:id - update a course. Responds 200 with the updated course, or 404 JSON.
// Fields left out of the body keep their old values. priceUsd is recalculated from hours.
router.put("/:id", (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: "Course not found" });
  const old = courses[i];
  const { title, category, hours, summary } = req.body || {};
  const updated = makeCourse(
    old.id,
    title !== undefined ? String(title) : old.title,
    category !== undefined ? String(category) : old.category,
    hours !== undefined ? Number(hours) || old.hours : old.hours,
    summary !== undefined ? String(summary) : old.summary
  );
  courses[i] = updated;
  res.json(updated);
});

// DELETE /api/courses/:id - remove a course. Responds 204 with an empty body, or 404 JSON.
router.delete("/:id", (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: "Course not found" });
  courses.splice(i, 1);
  res.status(204).end();
});

module.exports = router;
