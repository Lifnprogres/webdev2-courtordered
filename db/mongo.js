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

// The connected MongoClient (express-session's store reuses it instead of opening a new one).
function getClient() {
  if (!client) throw new Error("Database not connected yet");
  return client;
}

// Shortcut for the main collection.
function courses() {
  return getDb().collection("courses");
}

// Shortcut for user accounts (Milestone 4).
function users() {
  return getDb().collection("users");
}

// Indexes the app relies on. createIndex is safe to call every start (no-op if it exists).
async function ensureIndexes() {
  await users().createIndex({ email: 1 }, { unique: true }); // one account per email
  await courses().createIndex({ category: 1 });
}

async function close() {
  if (client) await client.close();
  client = null;
  db = null;
}

module.exports = { connect, getDb, getClient, courses, users, ensureIndexes, close };
