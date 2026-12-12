// Error-handling middleware. Express knows this is an error handler because it
// takes FOUR arguments (err, req, res, next). Express 5 forwards thrown errors and
// rejected promises from routes here automatically.
function errorHandler(err, req, res, next) {
  // express.json() throws this type when the request body is not valid JSON
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body" });
  }
  // Anything else is unexpected: log details on the server, send a generic message
  // to the client (never leak stack traces).
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
}

module.exports = errorHandler;
