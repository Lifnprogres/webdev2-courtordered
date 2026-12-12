// Auth middleware: protects routes on the SERVER, so hiding buttons in the
// front end is only a convenience, never the security.
//   401 Unauthorized = you are not signed in (we don't know who you are)
//   403 Forbidden    = you are signed in, but your role is not allowed to do this

// Any signed-in user.
function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: "Unauthorized: please sign in" });
  }
  next();
}

// Signed in AND one of the allowed roles, e.g. requireRole("admin").
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ error: "Unauthorized: please sign in" });
    }
    if (!allowedRoles.includes(req.session.role)) {
      return res.status(403).json({ error: "Forbidden: requires role " + allowedRoles.join(" or ") });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
