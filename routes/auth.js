// Authentication routes, mounted at /api/auth in app.js.
//   POST /api/auth/register  create a member account and sign in   (201)
//   POST /api/auth/login     sign in                                 (200)
//   POST /api/auth/logout    sign out, destroy the server session    (200)
//   GET  /api/auth/me        who am I?                               (200 or 401)
const express = require("express");
const bcrypt = require("bcryptjs");
const { ObjectId } = require("mongodb");
const db = require("../db/mongo");
const { validateCredentials, publicUser } = require("../models/userValidation");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// bcrypt "cost": 2^10 hashing rounds. Each hash gets its own random salt,
// which bcrypt stores inside the hash string ($2b$10$<salt><hash>).
const SALT_ROUNDS = 10;
const COOKIE_NAME = "co.sid";

// Start a fresh session for this user.
// regenerate() throws away any old session ID first (prevents "session fixation"),
// then we store ONLY the user id and role on the server side.
function signIn(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = String(user._id);
      req.session.role = user.role;
      req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { errors, value } = validateCredentials(req.body);
  if (errors.length) return res.status(400).json({ error: "Validation failed", details: errors });

  const passwordHash = await bcrypt.hash(value.password, SALT_ROUNDS); // salted, one-way
  // Role is ALWAYS "member" here. A "role" sent by the client is ignored on purpose;
  // admins are only created by the seed script.
  const user = { email: value.email, passwordHash, role: "member", createdAt: new Date() };
  try {
    const result = await db.users().insertOne(user);
    user._id = result.insertedId;
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "An account with that email already exists" });
    throw err; // anything else goes to the error handler (500)
  }
  await signIn(req, user);
  res.status(201).json({ user: publicUser(user) });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const b = req.body || {};
  if (typeof b.email !== "string" || typeof b.password !== "string" || !b.email.trim() || !b.password) {
    return res.status(400).json({ error: "Validation failed", details: ["email and password are required strings"] });
  }
  const user = await db.users().findOne({ email: b.email.trim().toLowerCase() });
  // Same message whether the email or the password is wrong, so attackers can't
  // discover which emails have accounts.
  const ok = user && (await bcrypt.compare(b.password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: "Invalid email or password" });

  await signIn(req, user);
  res.json({ user: publicUser(user) });
});

// POST /api/auth/logout - destroy the session in MongoDB and clear the cookie.
// After this, the old cookie points at nothing, so reusing it gets 401.
router.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    res.json({ message: "Signed out" });
  });
});

// GET /api/auth/me - the signed-in user, or 401
router.get("/me", requireAuth, async (req, res) => {
  const user = await db.users().findOne({ _id: new ObjectId(req.session.userId) });
  if (!user) return res.status(401).json({ error: "Unauthorized: please sign in" });
  res.json({ user: publicUser(user) });
});

module.exports = router;
