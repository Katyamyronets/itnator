import type {
  BootstrapPayload,
  FeedbackValue,
  QuizAnswerValue,
  ResultFeedbackStat,
} from "@/shared/types";

type Scores = Record<string, number>;

async function apiRequest<T>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function loadBootstrap() {
  return apiRequest<BootstrapPayload>("/api/bootstrap");
}

export async function createQuizResult(payload: {
  outcome: "win" | "lose";
  topSpecialtyId: string | null;
  answeredIds: number[];
  answersByQuestionId: Record<number, QuizAnswerValue | undefined>;
  scores: Scores;
}) {
  return apiRequest<{ id: number }>("/api/quiz-results", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function saveResultFeedback(payload: {
  quizResultId: number;
  feedback: FeedbackValue;
}) {
  return apiRequest<{ ok: true }>("/api/result-feedback", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loadResultFeedbackStats(payload?: {
  fromSpecialtyCode?: number;
  toSpecialtyCode?: number;
}) {
  const params = new URLSearchParams();

  if (payload?.fromSpecialtyCode !== undefined) {
    params.set("from", String(payload.fromSpecialtyCode));
  }

  if (payload?.toSpecialtyCode !== undefined) {
    params.set("to", String(payload.toSpecialtyCode));
  }

  const query = params.toString();
  const url = query
    ? `/api/result-feedback/stats?${query}`
    : "/api/result-feedback/stats";

  return apiRequest<{ items: ResultFeedbackStat[] }>(url);
}
