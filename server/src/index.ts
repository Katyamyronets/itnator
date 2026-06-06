import express, { type Request, type Response } from "express";
import cors from "cors";

import { db, parseJsonArray } from "./db.js";
import { initDb } from "./initDb.js";

initDb();

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

type DbSpecialtyRow = {
  id: string;
  name_uk: string;
  short_uk: string;
  focus_uk_json: string;
  typical_roles_uk_json: string;
  key_traits_uk_json: string;
  tags_json: string;
};

type DbQuestionRow = {
  id: number;
  text_uk: string;
  tags_json: string;
};

function getSpecialties() {
  const rows = db
    .prepare(
      `
            SELECT
              id,
              name_uk,
              short_uk,
              focus_uk_json,
              typical_roles_uk_json,
              key_traits_uk_json,
              tags_json
            FROM specialties
            ORDER BY CAST(id AS INTEGER)
          `,
    )
    .all() as DbSpecialtyRow[];

  return rows.map((row) => ({
    id: row.id,
    nameUk: row.name_uk,
    shortUk: row.short_uk,
    focusUk: parseJsonArray<string>(row.focus_uk_json),
    typicalRolesUk: parseJsonArray<string>(row.typical_roles_uk_json),
    keyTraitsUk: parseJsonArray<string>(row.key_traits_uk_json),
    tags: parseJsonArray<string>(row.tags_json),
  }));
}

function getQuestions() {
  const questionRows = db
    .prepare(
      `
            SELECT
              id,
              text_uk,
              tags_json
            FROM questions
            ORDER BY id
          `,
    )
    .all() as DbQuestionRow[];

  const weightRows = db
    .prepare(
      `
            SELECT
              question_id,
              specialty_id,
              weight
            FROM question_weights
            ORDER BY question_id, specialty_id
          `,
    )
    .all() as Array<{
    question_id: number;
    specialty_id: string;
    weight: number;
  }>;

  const weightsByQuestionId = new Map<number, Record<string, number>>();

  for (const row of weightRows) {
    if (!weightsByQuestionId.has(row.question_id)) {
      weightsByQuestionId.set(row.question_id, {});
    }

    weightsByQuestionId.get(row.question_id)![row.specialty_id] = row.weight;
  }

  return questionRows.map((row) => ({
    id: row.id,
    textUk: row.text_uk,
    tags: parseJsonArray<string>(row.tags_json),
    weights: weightsByQuestionId.get(row.id) ?? {},
  }));
}

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get("/api/bootstrap", (_req: Request, res: Response) => {
  res.json({
    specialties: getSpecialties(),
    questions: getQuestions(),
  });
});

app.get("/api/specialties", (_req: Request, res: Response) => {
  res.json(getSpecialties());
});

app.get("/api/questions", (_req: Request, res: Response) => {
  res.json(getQuestions());
});

app.get("/api/result-feedback/stats", (req: Request, res: Response) => {
  try {
    const fromRaw = String(req.query.from ?? "121");
    const toRaw = String(req.query.to ?? "126");

    const from = Number.parseInt(fromRaw, 10);
    const to = Number.parseInt(toRaw, 10);

    if (!Number.isInteger(from) || !Number.isInteger(to)) {
      return res.status(400).json({ error: "from/to must be integers" });
    }

    if (from > to) {
      return res.status(400).json({ error: "from must be <= to" });
    }

    const rows = db
      .prepare(
        `
          SELECT
            s.id AS specialty_id,
            COALESCE(SUM(CASE WHEN rf.feedback = 'liked' THEN 1 ELSE 0 END), 0) AS likes,
            COALESCE(SUM(CASE WHEN rf.feedback = 'disliked' THEN 1 ELSE 0 END), 0) AS dislikes
          FROM specialties s
          LEFT JOIN quiz_results qr
            ON qr.top_specialty_id = s.id
           AND qr.outcome = 'win'
          LEFT JOIN result_feedback rf
            ON rf.quiz_result_id = qr.id
          WHERE CAST(s.id AS INTEGER) BETWEEN ? AND ?
          GROUP BY s.id
          ORDER BY CAST(s.id AS INTEGER)
        `,
      )
      .all(from, to) as Array<{
      specialty_id: string;
      likes: number;
      dislikes: number;
    }>;

    return res.json({
      items: rows.map((row) => ({
        specialtyId: row.specialty_id,
        likes: Number(row.likes) || 0,
        dislikes: Number(row.dislikes) || 0,
      })),
    });
  } catch (error) {
    console.error("Failed to load result feedback stats:", error);

    return res.status(500).json({
      error: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
});

app.post("/api/quiz-results", (req: Request, res: Response) => {
  try {
    const {
      outcome,
      topSpecialtyId,
      answeredIds,
      answersByQuestionId,
      scores,
    } = req.body ?? {};

    if (outcome !== "win" && outcome !== "lose") {
      return res.status(400).json({ error: "Invalid outcome" });
    }

    if (!Array.isArray(answeredIds)) {
      return res.status(400).json({ error: "answeredIds must be an array" });
    }

    if (!answersByQuestionId || typeof answersByQuestionId !== "object") {
      return res
        .status(400)
        .json({ error: "answersByQuestionId must be an object" });
    }

    if (!scores || typeof scores !== "object") {
      return res.status(400).json({ error: "scores must be an object" });
    }

    const stmt = db.prepare(`
      INSERT INTO quiz_results (
        outcome,
        top_specialty_id,
        answered_ids_json,
        answers_json,
        scores_json
      ) VALUES (?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      outcome,
      topSpecialtyId ?? null,
      JSON.stringify(answeredIds),
      JSON.stringify(answersByQuestionId),
      JSON.stringify(scores),
    );

    return res.status(201).json({
      id: Number(result.lastInsertRowid),
    });
  } catch (error) {
    console.error("Failed to create quiz result:", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Internal Server Error",
    });
  }
});

app.post("/api/result-feedback", (req: Request, res: Response) => {
  const { quizResultId, feedback } = req.body ?? {};

  if (typeof quizResultId !== "number" || !Number.isInteger(quizResultId)) {
    return res.status(400).json({ error: "quizResultId must be an integer" });
  }

  if (feedback !== "liked" && feedback !== "disliked") {
    return res.status(400).json({ error: "Invalid feedback" });
  }

  const resultExists = db
    .prepare(`SELECT id FROM quiz_results WHERE id = ?`)
    .get(quizResultId) as { id: number } | undefined;

  if (!resultExists) {
    return res.status(404).json({ error: "quiz result not found" });
  }

  db.prepare(
    `
      INSERT INTO result_feedback (
        quiz_result_id,
        feedback
      ) VALUES (?, ?)
      ON CONFLICT(quiz_result_id) DO UPDATE SET
        feedback = excluded.feedback,
        created_at = CURRENT_TIMESTAMP
    `,
  ).run(quizResultId, feedback);

  return res.status(201).json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`🚀 API server is running at http://localhost:${PORT}`);
});
