// Validation for course data sent by clients (POST and PUT bodies).
//
// Safety idea: we NEVER pass req.body straight to MongoDB. We check each allowed
// field's type and build a brand-new object from only those fields (a whitelist).
// Anything else in the body (for example "priceUsd", "_id", or "$where") is ignored,
// and an object like { "$gt": "" } fails the "must be a string" check.
const { ObjectId } = require("mongodb");

const RATE_PER_HOUR_USD = 1; // CourtOrdered.me pricing: $1 per hour
const MAX_HOURS = 100;

// True when a value is a string with real content (not just spaces).
function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

// Check a course body. Returns { errors: [...], value: {...} }.
// errors is empty when the body is valid; value holds the clean document to save.
function validateCourse(body) {
  const errors = [];
  const b = body && typeof body === "object" ? body : {};

  if (!isNonEmptyString(b.title)) errors.push("title is required and must be a non-empty string");
  else if (b.title.trim().length > 120) errors.push("title must be 120 characters or fewer");

  if (!isNonEmptyString(b.category)) errors.push("category is required and must be a non-empty string");
  else if (b.category.trim().length > 60) errors.push("category must be 60 characters or fewer");

  // typeof check means "8" (a string) is rejected; the front end sends real numbers.
  if (typeof b.hours !== "number" || !Number.isFinite(b.hours) || b.hours <= 0) {
    errors.push("hours is required and must be a positive number");
  } else if (b.hours > MAX_HOURS) {
    errors.push("hours must be " + MAX_HOURS + " or fewer");
  }

  if (!isNonEmptyString(b.summary)) errors.push("summary is required and must be a non-empty string");
  else if (b.summary.trim().length > 1000) errors.push("summary must be 1000 characters or fewer");

  if (errors.length) return { errors, value: null };

  // Build the document from whitelisted, validated fields only.
  return {
    errors,
    value: {
      title: b.title.trim(),
      category: b.category.trim(),
      hours: b.hours,
      priceUsd: b.hours * RATE_PER_HOUR_USD, // computed on the server, never trusted from the client
      format: "Self-paced online",
      summary: b.summary.trim(),
      certificateIncluded: true
    }
  };
}

// Turn the :id from the URL into an ObjectId, or null if it is not a valid id.
// ObjectId.isValid() alone also accepts any 12-character string, so we also
// require the normal 24 hex character form.
function toObjectId(id) {
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id) || !ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

module.exports = { validateCourse, toObjectId, RATE_PER_HOUR_USD };
