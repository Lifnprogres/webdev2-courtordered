// Validation for register/login bodies.
// Like course validation, we only read the fields we expect and check their types,
// so objects such as { "$ne": null } can never reach a MongoDB query.

// Simple, readable email check: something@something.something, no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72; // bcrypt only uses the first 72 bytes, so we cap it

// Returns { errors: [...], value: { email, password } }.
function validateCredentials(body) {
  const errors = [];
  const b = body && typeof body === "object" ? body : {};

  let email = "";
  if (typeof b.email !== "string" || !b.email.trim()) {
    errors.push("email is required and must be a string");
  } else {
    email = b.email.trim().toLowerCase(); // store and compare emails in lowercase
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.push("email must be a valid email address");
  }

  if (typeof b.password !== "string") {
    errors.push("password is required and must be a string");
  } else if (b.password.length < MIN_PASSWORD) {
    errors.push("password must be at least " + MIN_PASSWORD + " characters");
  } else if (Buffer.byteLength(b.password, "utf8") > MAX_PASSWORD) {
    errors.push("password must be " + MAX_PASSWORD + " bytes or fewer");
  }

  return { errors, value: errors.length ? null : { email, password: b.password } };
}

// The user fields that are safe to send to the browser (never the password hash).
function publicUser(user) {
  return { id: String(user._id), email: user.email, role: user.role };
}

module.exports = { validateCredentials, publicUser, MIN_PASSWORD };
