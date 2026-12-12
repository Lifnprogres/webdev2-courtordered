// Entry point: connects to MongoDB, then starts the server. Run with: npm start
// dotenv copies values from .env (git-ignored) into process.env.
// Real environment variables win over .env, which is how tests point at a test DB.
require("dotenv").config({ quiet: true });

const db = require("./db/mongo");

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

async function start() {
  if (!process.env.SESSION_SECRET) {
    console.error("SESSION_SECRET is not set. Copy .env.example to .env and set a random value (see README).");
    process.exit(1);
  }
  try {
    await db.connect(MONGODB_URI);
    await db.ensureIndexes();
  } catch (err) {
    console.error("Could not connect to MongoDB:", err.message);
    console.error("Is mongod running, and is MONGODB_URI set in .env? (see README)");
    process.exit(1);
  }
  // Load the app only AFTER the DB is connected: its session store reuses the same MongoClient.
  const app = require("./app");
  app.listen(PORT, () => {
    console.log("CourtOrdered.me server listening on http://localhost:" + PORT);
  });
}

start();
