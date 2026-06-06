import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dbDir = path.resolve(process.cwd(), "server", "db");
const dbPath = path.join(dbDir, "itnator.sqlite");

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function parseJsonArray<T>(value: string | null | undefined): T[] {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function closeDb() {
  db.close();
}
