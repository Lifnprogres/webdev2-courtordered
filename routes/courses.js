// REST API for the main collection: courses (Milestone 3, stored in MongoDB).
// app.js mounts this router with app.use("/api/courses", coursesRouter),
// so "/" here means /api/courses and "/:id" means /api/courses/:id.
//
// Who can do what (Milestone 4, enforced here on the server):
//   GET  list / one        -> public (anyone)
//   POST / PUT / DELETE    -> admin only (401 if signed out, 403 if signed in as member)
//
// Express 5 passes errors from async handlers (for example a lost DB connection)
// to the error-handling middleware automatically, so no try/catch is needed here.
const express = require("express");
const db = require("../db/mongo");
const { validateCourse, toObjectId } = require("../models/courseValidation");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

// Case-insensitive comparison for the category filter ("parenting" matches "Parenting"),
// done by MongoDB collation instead of building a regex from user input.
const CASE_INSENSITIVE = { locale: "en", strength: 2 };

// Shared 400 response for bad course bodies.
function validationError(res, errors) {
  return res.status(400).json({ error: "Validation failed", details: errors });
}

// GET /api/courses - list all courses (oldest first). Optional ?category=Parenting
router.get("/", async (req, res) => {
  const filter = {};
  const { category } = req.query;
  // Only use the filter when it is a plain string (ignores ?category[$ne]=x tricks).
  if (typeof category === "string" && category.trim()) {
    filter.category = category.trim();
  }
  const list = await db.courses().find(filter).collation(CASE_INSENSITIVE).sort({ _id: 1 }).toArray();
  res.json(list);
});

// GET /api/courses/:id - one course, or 404 JSON (also for ids that are not valid ObjectIds)
router.get("/:id", async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(404).json({ error: "Course not found" });
  const course = await db.courses().findOne({ _id });
  if (!course) return res.status(404).json({ error: "Course not found" });
  res.json(course);
});

// POST /api/courses - create a course. 201 with the saved course, or 400 JSON.
router.post("/", requireRole("admin"), async (req, res) => {
  const { errors, value } = validateCourse(req.body);
  if (errors.length) return validationError(res, errors);
  const now = new Date();
  const doc = { ...value, createdAt: now, updatedAt: now };
  const result = await db.courses().insertOne(doc);
  res.status(201).json({ _id: result.insertedId, ...doc });
});

// PUT /api/courses/:id - replace a course's fields. 200 with the updated course,
// 404 JSON if it does not exist, 400 JSON if the body is missing/wrong-typed fields.
router.put("/:id", requireRole("admin"), async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(404).json({ error: "Course not found" });
  const { errors, value } = validateCourse(req.body);
  if (errors.length) return validationError(res, errors);
  const updated = await db.courses().findOneAndUpdate(
    { _id },
    { $set: { ...value, updatedAt: new Date() } },
    { returnDocument: "after" } // give back the document AFTER the update
  );
  if (!updated) return res.status(404).json({ error: "Course not found" });
  res.json(updated);
});

// DELETE /api/courses/:id - 204 with an empty body, or 404 JSON.
router.delete("/:id", requireRole("admin"), async (req, res) => {
  const _id = toObjectId(req.params.id);
  if (!_id) return res.status(404).json({ error: "Course not found" });
  const result = await db.courses().deleteOne({ _id });
  if (result.deletedCount === 0) return res.status(404).json({ error: "Course not found" });
  res.status(204).end();
});

module.exports = router;
