export type QuizAnswerValue = "yes" | "rather_yes" | "idk" | "rather_no" | "no";

export type QuizQuestion = {
  id: number;
  textUk: string;
  weights: Record<string, number>;
  tags: string[];
};

export type CoreQuestion = {
  id: number;
  weights: Record<string, number>;
  tags?: string[];
};

export type DebugQuestion = Pick<QuizQuestion, "id" | "textUk">;

export type Specialty = {
  id: string;
  nameUk: string;
  shortUk: string;
  focusUk: string[];
  typicalRolesUk: string[];
  keyTraitsUk: string[];
  tags: string[];
};

export type BootstrapPayload = {
  questions: QuizQuestion[];
  specialties: Specialty[];
};

export type QuizOutcome = "in_progress" | "win" | "lose";

export type FeedbackValue = "liked" | "disliked";

export type ResultFeedbackStat = {
  specialtyId: string;
  likes: number;
  dislikes: number;
};
