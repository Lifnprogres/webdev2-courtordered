// Entry point: connects to MongoDB, then starts the server. Run with: npm start
// dotenv copies values from .env (git-ignored) into process.env.
// Real environment variables win over .env, which is how tests point at a test DB.
require("dotenv").config({ quiet: true });

const app = require("./app");
const db = require("./db/mongo");

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

async function start() {
  try {
    await db.connect(MONGODB_URI);
  } catch (err) {
    console.error("Could not connect to MongoDB:", err.message);
    console.error("Is mongod running, and is MONGODB_URI set in .env? (see README)");
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log("CourtOrdered.me server listening on http://localhost:" + PORT);
  });
}

start();
