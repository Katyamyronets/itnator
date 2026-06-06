import { db } from "./db.js";

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS specialties (
                                             id TEXT PRIMARY KEY,
                                             name_uk TEXT NOT NULL,
                                             short_uk TEXT NOT NULL,
                                             focus_uk_json TEXT NOT NULL,
                                             typical_roles_uk_json TEXT NOT NULL,
                                             key_traits_uk_json TEXT NOT NULL,
                                             tags_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
                                           id INTEGER PRIMARY KEY,
                                           text_uk TEXT NOT NULL,
                                           tags_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS question_weights (
                                                  question_id INTEGER NOT NULL,
                                                  specialty_id TEXT NOT NULL,
                                                  weight REAL NOT NULL,
                                                  PRIMARY KEY (question_id, specialty_id),
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE CASCADE
      );

    CREATE TABLE IF NOT EXISTS quiz_results (
                                              id INTEGER PRIMARY KEY AUTOINCREMENT,
                                              outcome TEXT NOT NULL CHECK (outcome IN ('win', 'lose')),
      top_specialty_id TEXT NULL,
      answered_ids_json TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      scores_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (top_specialty_id) REFERENCES specialties(id) ON DELETE SET NULL
      );

    CREATE TABLE IF NOT EXISTS result_feedback (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 quiz_result_id INTEGER NOT NULL UNIQUE,
                                                 feedback TEXT NOT NULL CHECK (feedback IN ('liked', 'disliked')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (quiz_result_id) REFERENCES quiz_results(id) ON DELETE CASCADE
      );

    CREATE INDEX IF NOT EXISTS idx_question_weights_question_id
      ON question_weights(question_id);

    CREATE INDEX IF NOT EXISTS idx_question_weights_specialty_id
      ON question_weights(specialty_id);

    CREATE INDEX IF NOT EXISTS idx_quiz_results_created_at
      ON quiz_results(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_quiz_results_top_specialty_id
      ON quiz_results(top_specialty_id);

    CREATE INDEX IF NOT EXISTS idx_result_feedback_created_at
      ON result_feedback(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_result_feedback_quiz_result_id
      ON result_feedback(quiz_result_id);
  `);
}
