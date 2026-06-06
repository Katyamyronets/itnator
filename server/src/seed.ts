import fs from "node:fs";
import path from "node:path";

import { db, closeDb } from "./db.js";
import { initDb } from "./initDb.js";

type SpecialtySeed = {
  id: string;
  nameUk: string;
  shortUk: string;
  focusUk: string[];
  typicalRolesUk: string[];
  keyTraitsUk: string[];
  tags: string[];
};

type QuestionSeed = {
  id: number;
  textUk: string;
  tags: string[];
  weights: Record<string, number>;
};

const projectRoot = process.cwd();
const questionsPath = path.join(projectRoot, "src", "data", "questions.json");
const specialtiesPath = path.join(
  projectRoot,
  "src",
  "data",
  "specialties.json",
);

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function seed() {
  initDb();

  const specialties = readJsonFile<SpecialtySeed[]>(specialtiesPath);
  const questions = readJsonFile<QuestionSeed[]>(questionsPath);

  const insertSpecialty = db.prepare(`
    INSERT OR REPLACE INTO specialties (
      id,
      name_uk,
      short_uk,
      focus_uk_json,
      typical_roles_uk_json,
      key_traits_uk_json,
      tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertQuestion = db.prepare(`
    INSERT OR REPLACE INTO questions (
      id,
      text_uk,
      tags_json
    ) VALUES (?, ?, ?)
  `);

  const deleteAllWeights = db.prepare(`DELETE FROM question_weights`);

  const insertWeight = db.prepare(`
    INSERT OR REPLACE INTO question_weights (
      question_id,
      specialty_id,
      weight
    ) VALUES (?, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const specialty of specialties) {
      insertSpecialty.run(
        specialty.id,
        specialty.nameUk,
        specialty.shortUk,
        JSON.stringify(specialty.focusUk),
        JSON.stringify(specialty.typicalRolesUk),
        JSON.stringify(specialty.keyTraitsUk),
        JSON.stringify(specialty.tags),
      );
    }

    for (const question of questions) {
      insertQuestion.run(
        question.id,
        question.textUk,
        JSON.stringify(question.tags ?? []),
      );
    }

    deleteAllWeights.run();

    for (const question of questions) {
      for (const [specialtyId, weight] of Object.entries(
        question.weights ?? {},
      )) {
        insertWeight.run(question.id, specialtyId, weight);
      }
    }
  });

  tx();

  console.log("✅ Seed completed");
  console.log(`   specialties: ${specialties.length}`);
  console.log(`   questions: ${questions.length}`);
}

seed();
closeDb();
