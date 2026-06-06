import type { QuizQuestion, Specialty } from "@/shared/types";

let questionsCatalog: QuizQuestion[] = [];
let specialtiesCatalog: Specialty[] = [];

export function setQuestionsCatalog(questions: QuizQuestion[]) {
  questionsCatalog = [...questions].sort((a, b) => a.id - b.id);
}

export function setSpecialtiesCatalog(specialties: Specialty[]) {
  specialtiesCatalog = [...specialties].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}

export function getQuestionsCatalog(): QuizQuestion[] {
  return questionsCatalog;
}

export function getSpecialtiesCatalog(): Specialty[] {
  return specialtiesCatalog;
}
