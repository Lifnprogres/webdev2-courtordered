// MongoDB connection helper.
// We open ONE MongoClient when the server starts and reuse it for every request
// (opening a connection per request would be slow and wasteful).
const { MongoClient } = require("mongodb");

let client = null;
let db = null;

// Connect once. The URI comes from the MONGODB_URI environment variable (.env locally).
// The database name is taken from the URI path, e.g. .../courtordered_webdev2
async function connect(uri) {
  if (db) return db;
  if (!uri) throw new Error("MONGODB_URI is not set. Copy .env.example to .env first.");
  client = new MongoClient(uri);
  await client.connect();
  db = client.db();
  await db.command({ ping: 1 }); // fail fast if the server is not reachable
  return db;
}

// The connected database (throws if connect() was never called).
function getDb() {
  if (!db) throw new Error("Database not connected yet");
  return db;
}

// Shortcut for the main collection.
function courses() {
  return getDb().collection("courses");
}

async function close() {
  if (client) await client.close();
  client = null;
  db = null;
}

module.exports = { connect, getDb, courses, close };
