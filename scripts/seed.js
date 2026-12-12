// Seed script: loads the 5 CourtOrdered.me starter courses into MongoDB.
// Run with: npm run seed   (uses MONGODB_URI from .env)
//
// It is IDEMPOTENT: running it again does not create duplicates. Each starter
// course is matched by its title and "upserted" (updated if it exists, inserted
// if it does not). Courses you added yourself are left alone.
require("dotenv").config({ quiet: true });
const { MongoClient } = require("mongodb");
const { validateCourse } = require("../models/courseValidation");

// Starter data. Copy is informational only: no court-acceptance promises,
// no legal, medical, or clinical advice.
const STARTER_COURSES = [
  { title: "Anger Management", category: "Anger Management", hours: 8,
    summary: "An 8-hour self-paced course on recognizing anger triggers and practicing calmer ways to respond." },
  { title: "Parenting", category: "Parenting", hours: 4,
    summary: "A 4-hour self-paced course covering everyday parenting routines, communication, and setting expectations." },
  { title: "Co-Parenting", category: "Co-Parenting", hours: 6,
    summary: "A 6-hour self-paced course on communicating and coordinating schedules with a co-parent." },
  { title: "Substance Abuse Education", category: "Substance Abuse Education", hours: 8,
    summary: "An 8-hour self-paced educational course about substance use, its effects, and where to find support resources." },
  { title: "Impulse Control & Decision Making", category: "Decision Making", hours: 4,
    summary: "A 4-hour self-paced course on pausing before acting and weighing the likely consequences of choices." }
];

async function seed(uri) {
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const courses = client.db().collection("courses");
    await courses.createIndex({ category: 1 }); // speeds up ?category= filtering
    let inserted = 0;
    let updated = 0;
    // One at a time, in order, so the starter courses keep their listed order.
    for (const raw of STARTER_COURSES) {
      // Run starter data through the same validation as the API (also sets priceUsd).
      const { errors, value } = validateCourse(raw);
      if (errors.length) throw new Error("Bad starter course " + raw.title + ": " + errors.join(", "));
      const now = new Date();
      const result = await courses.updateOne(
        { title: value.title },
        { $set: { ...value, updatedAt: now }, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
      if (result.upsertedCount) inserted++;
      else updated++;
    }
    const total = await courses.countDocuments();
    return { inserted, updated, total };
  } finally {
    await client.close();
  }
}

// Run directly ("node scripts/seed.js"), or require() it from tests.
if (require.main === module) {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set. Copy .env.example to .env first.");
    process.exit(1);
  }
  seed(uri)
    .then((r) => console.log("Seed complete: " + r.inserted + " inserted, " + r.updated + " already present (updated). Courses in DB: " + r.total))
    .catch((err) => { console.error("Seed failed:", err.message); process.exit(1); });
}

module.exports = { seed, STARTER_COURSES };
