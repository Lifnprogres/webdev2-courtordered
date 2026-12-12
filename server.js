// Entry point: starts the server. Run with: npm start
const app = require("./app");

// Port comes from the environment (e.g. PORT=4000 npm start), with 3000 as the default.
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`CourtOrdered.me server listening on http://localhost:${PORT}`);
});
