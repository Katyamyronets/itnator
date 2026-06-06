import { useEffect, useMemo, useRef } from "react";

import { createQuizResult } from "@/lib/api";
import {
  readStoredQuizResultId,
  writeStoredQuizResultId,
} from "@/lib/quizResultSession";
import type { QuizAnswerValue } from "@/shared/types";

type Scores = Record<string, number>;

type UsePersistQuizResultArgs = {
  outcome: "win" | "lose";
  topSpecialtyId: string | null;
  answeredIds: number[];
  answersByQuestionId: Record<number, QuizAnswerValue | undefined>;
  scores: Scores;
};

export function usePersistQuizResult({
  outcome,
  topSpecialtyId,
  answeredIds,
  answersByQuestionId,
  scores,
}: UsePersistQuizResultArgs) {
  const didSendRef = useRef(false);

  const answeredIdsKey = useMemo(
    () => JSON.stringify(answeredIds),
    [answeredIds],
  );

  const answersByQuestionIdKey = useMemo(
    () => JSON.stringify(answersByQuestionId),
    [answersByQuestionId],
  );

  const scoresKey = useMemo(() => JSON.stringify(scores), [scores]);

  useEffect(() => {
    if (didSendRef.current) return;

    const existingId = readStoredQuizResultId();
    if (existingId) {
      didSendRef.current = true;
      return;
    }

    didSendRef.current = true;

    void createQuizResult({
      outcome,
      topSpecialtyId,
      answeredIds,
      answersByQuestionId,
      scores,
    })
      .then((result) => {
        writeStoredQuizResultId(result.id);
      })
      .catch((error) => {
        didSendRef.current = false;
        console.error("Failed to persist quiz result:", error);
      });

  }, [
    outcome,
    topSpecialtyId,
    answeredIdsKey,
    answersByQuestionIdKey,
    scoresKey,
  ]);
}
