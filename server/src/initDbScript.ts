import { closeDb } from "./db.js";
import { initDb } from "./initDb.js";

initDb();
console.log("✅ SQLite schema initialized");
closeDb();
