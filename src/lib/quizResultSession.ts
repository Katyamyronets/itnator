const QUIZ_RESULT_ID_KEY = "itnator_quiz_result_id";

export function readStoredQuizResultId(): number | null {
  if (typeof window === "undefined") return null;

  const raw = sessionStorage.getItem(QUIZ_RESULT_ID_KEY);
  if (!raw) return null;

  const parsed = Number(raw);
  return Number.isInteger(parsed) ? parsed : null;
}

export function writeStoredQuizResultId(id: number) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(QUIZ_RESULT_ID_KEY, String(id));
}

export function clearStoredQuizResultId() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(QUIZ_RESULT_ID_KEY);
}
