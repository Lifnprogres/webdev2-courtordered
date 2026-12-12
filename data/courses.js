// In-memory data for the main collection: "courses" (Milestone 2).
// The array can now be changed by POST/PUT/DELETE, but it resets every time the
// server restarts. Milestone 3 moves it into MongoDB.
//
// Fields for each course:
//   id, title, category, hours, priceUsd, format, summary, certificateIncluded
//
// Pricing rule: CourtOrdered.me is $1 per hour, so priceUsd is always hours * 1.
// The server computes it; clients never send their own price.
//
// Copy rule: summaries are informational only. They never promise court
// acceptance and never give legal, medical, or clinical advice.

const RATE_PER_HOUR_USD = 1;

// Build one course object and set priceUsd from hours automatically.
function makeCourse(id, title, category, hours, summary) {
  return {
    id,
    title,
    category,
    hours,
    priceUsd: hours * RATE_PER_HOUR_USD,
    format: "Self-paced online",
    summary,
    certificateIncluded: true
  };
}

const courses = [
  makeCourse(1, "Anger Management", "Anger Management", 8,
    "An 8-hour self-paced course on recognizing anger triggers and practicing calmer ways to respond."),
  makeCourse(2, "Parenting", "Parenting", 4,
    "A 4-hour self-paced course covering everyday parenting routines, communication, and setting expectations."),
  makeCourse(3, "Co-Parenting", "Co-Parenting", 6,
    "A 6-hour self-paced course on communicating and coordinating schedules with a co-parent."),
  makeCourse(4, "Substance Abuse Education", "Substance Abuse Education", 8,
    "An 8-hour self-paced educational course about substance use, its effects, and where to find support resources."),
  makeCourse(5, "Impulse Control & Decision Making", "Decision Making", 4,
    "A 4-hour self-paced course on pausing before acting and weighing the likely consequences of choices.")
];

// Next id to hand out for a new course (one more than the highest starter id).
let nextId = courses.length + 1;
function takeNextId() {
  return nextId++;
}

module.exports = { courses, makeCourse, takeNextId, RATE_PER_HOUR_USD };
