// 404 handler: app.js mounts this after every route, so it only runs when
// no route matched. Works for any method (GET, POST, PUT, DELETE, ...).
function notFound(req, res) {
  res.status(404).json({ error: "Not found", method: req.method, path: req.path });
}

module.exports = notFound;
