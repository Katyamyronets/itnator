import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getQuestionsCatalog } from "@/lib/catalog";
import type { QuizQuestion } from "@/shared/types";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/app/routes";
import { useQuizStore, type AnswerValue } from "@/store/quizStore";
import { DebugPanel } from "@/components/common/DebugPanel";

type Answer = {
  value: AnswerValue;
  label: string;
};

const guessingMascots = Object.values(
  import.meta.glob("/src/assets/mascot/Guessing_*.png", {
    eager: true,
    import: "default",
  }),
) as string[];

const MAX_QUESTIONS = 15;

const MASCOT_ORDER_KEY = "itn_quiz_guessing_mascot_order_v1";

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function readMascotOrder(): string[] | null {
  try {
    const raw = sessionStorage.getItem(MASCOT_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const list = parsed.filter((x): x is string => typeof x === "string");
    return list.length ? list : null;
  } catch {
    return null;
  }
}

function writeMascotOrder(list: string[]) {
  try {
    sessionStorage.setItem(MASCOT_ORDER_KEY, JSON.stringify(list));
  } catch {
    return;
  }
}

function clearMascotOrder() {
  try {
    sessionStorage.removeItem(MASCOT_ORDER_KEY);
  } catch {
    return;
  }
}

function ensureSessionMascotOrder(): string[] {
  if (guessingMascots.length === 0) return [];

  const existing = readMascotOrder();
  if (existing && existing.length > 0) return existing;

  const shuffled = shuffle(guessingMascots);
  const picked = shuffled.slice(0, Math.min(MAX_QUESTIONS, shuffled.length));
  writeMascotOrder(picked);
  return picked;
}

function mascotAtStep(order: string[], answeredCount: number): string {
  if (order.length === 0) return "";
  const idx = Math.min(answeredCount, order.length - 1);
  return order[idx] ?? order[0] ?? "";
}

export function QuizPage() {
  const navigate = useNavigate();
  const contentH = "h-[calc(100dvh-3.5rem-3rem)]";

  const questions = useMemo<QuizQuestion[]>(() => {
    return getQuestionsCatalog();
  }, []);

  const currentQuestionId = useQuizStore((s) => s.currentQuestionId);
  const answeredIds = useQuizStore((s) => s.answeredIds);
  const answersByQuestionId = useQuizStore((s) => s.answersByQuestionId);
  const setAnswer = useQuizStore((s) => s.setAnswer);
  const next = useQuizStore((s) => s.next);
  const outcome = useQuizStore((s) => s.outcome);
  const reset = useQuizStore((s) => s.reset);
  const debugLogs = useQuizStore((s) => s.logs ?? []);

  const [debugOpen, setDebugOpen] = useState(false);
  const [mascotOrder, setMascotOrder] = useState<string[]>(() =>
    ensureSessionMascotOrder(),
  );

  const didInitRef = useRef(false);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    if (outcome !== "in_progress") {
      clearMascotOrder();
      reset();

      queueMicrotask(() => {
        setMascotOrder(ensureSessionMascotOrder());
      });
    }
  }, [outcome, reset]);

  useEffect(() => {
    if (outcome === "win") navigate(ROUTES.resultWinIntro, { replace: true });
    if (outcome === "lose") navigate(ROUTES.resultLose, { replace: true });
  }, [outcome, navigate]);

  const q = questions.find((x) => x.id === currentQuestionId) ?? questions[0];
  const questionId = q?.id ?? 1;
  const questionText = q?.textUk ?? "Питання завантажується…";

  const selected: AnswerValue | null = answersByQuestionId[questionId] ?? null;

  const answers = useMemo<Answer[]>(
    () => [
      { value: "yes", label: "Так" },
      { value: "rather_yes", label: "Скоріше так" },
      { value: "idk", label: "Не знаю" },
      { value: "rather_no", label: "Скоріше ні" },
      { value: "no", label: "Ні" },
    ],
    [],
  );

  const canGoNext = selected !== null;

  const answeredCount = answeredIds.length;
  const stepNo = Math.min(answeredCount + 1, MAX_QUESTIONS);

  const mascotSrc = useMemo(
    () => mascotAtStep(mascotOrder, answeredCount),
    [mascotOrder, answeredCount],
  );

  return (
    <section
      className={[
        "relative overflow-hidden",
        "min-h-[calc(100dvh-3.5rem-3rem)] lg:" + contentH,
      ].join(" ")}
    >
      <style>{`
        @media (max-height: 820px) {
          .itn-quiz-card { padding: 28px !important; }
          .itn-quiz-title { font-size: 38px !important; line-height: 1.15 !important; }
          .itn-quiz-gap { margin-top: 28px !important; }
        }

        @media (max-height: 720px) {
          .itn-quiz-card { padding: 22px !important; }
          .itn-quiz-title { font-size: 34px !important; line-height: 1.14 !important; }
          .itn-quiz-gap { margin-top: 18px !important; }
          .itn-quiz-answers { max-height: 44vh; overflow: auto; }
        }

        @media (max-height: 640px) {
          .itn-quiz-card { padding: 18px !important; }
          .itn-quiz-title { font-size: 30px !important; line-height: 1.12 !important; }
          .itn-quiz-answers { max-height: 38vh; overflow: auto; }
        }

        @media (prefers-reduced-motion: reduce) {
          .itn-quiz-answers { scroll-behavior: auto !important; }
        }
      `}</style>

      <div
        className={[
          "mx-auto flex items-center",
          "min-h-[calc(100dvh-3.5rem-3rem)] lg:" + contentH,
          "max-w-7xl px-4 sm:px-6 md:px-10",
          "lg:pr-105 xl:pr-130",
        ].join(" ")}
      >
        <div className="relative z-10 w-full max-w-180">
          <div key={questionId} className="itn-reveal">
            <div
              className={[
                "itn-quiz-card relative overflow-hidden rounded-[28px] border border-white/30 bg-white/22",
                "p-4 sm:p-6 md:p-8 lg:p-10",
                "shadow-[0_50px_140px_-70px_rgba(0,0,0,0.55)] backdrop-blur-3xl",
              ].join(" ")}
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_12%_8%,rgba(255,255,255,0.80)_0%,rgba(255,255,255,0.22)_40%,rgba(255,255,255,0)_70%)]" />
              <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-400/18 blur-3xl" />
              <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-violet-500/16 blur-3xl" />

              <div className="relative">
                <div className="mb-4 text-center text-sm font-medium text-slate-700/65">
                  Питання {stepNo}/{MAX_QUESTIONS}
                </div>

                <h1
                  className={[
                    "itn-quiz-title text-center font-semibold tracking-tight text-slate-900",
                    "text-[28px] leading-snug sm:text-[34px] sm:leading-snug md:text-4xl md:leading-tight lg:text-[44px] lg:leading-tight",
                  ].join(" ")}
                >
                  {questionText}
                </h1>

                <div
                  className={[
                    "itn-quiz-gap mt-6 sm:mt-8 lg:mt-10",
                    "itn-quiz-answers",
                    "overflow-hidden rounded-2xl border border-white/30 bg-white/18 backdrop-blur-2xl",
                  ].join(" ")}
                >
                  {answers.map((a, idx) => {
                    const isActive = selected === a.value;
                    const delayMs = 90 + idx * 55;

                    return (
                      <div
                        key={a.value}
                        className="relative itn-reveal"
                        style={{ animationDelay: `${delayMs}ms` }}
                      >
                        <button
                          type="button"
                          onClick={() => setAnswer(a.value)}
                          className={[
                            "group relative flex w-full items-center justify-between gap-4",
                            "px-4 py-3 sm:px-5 sm:py-4 md:px-6 md:py-4.5 lg:px-8 lg:py-4.5",
                            "text-left",
                            "isolate",
                            "transform-gpu will-change-transform",
                            "transition-[transform,background-color,box-shadow] duration-220 ease-out",
                            "hover:-translate-y-px",
                            "hover:bg-white/14",
                            "hover:shadow-[0_16px_34px_rgba(0,0,0,0.08)]",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
                            "scale-100",
                          ].join(" ")}
                          aria-pressed={isActive}
                        >
                          <span
                            className={[
                              "relative z-10 font-semibold",
                              "text-base sm:text-lg",
                              isActive ? "text-slate-900" : "text-slate-900/90",
                            ].join(" ")}
                          >
                            {a.label}
                          </span>

                          <span
                            className={[
                              "relative z-10",
                              "text-slate-900/55 transition-opacity duration-200",
                              isActive ? "opacity-100" : "opacity-0",
                            ].join(" ")}
                            aria-hidden="true"
                          >
                            ✓
                          </span>

                          <span
                            className={[
                              "pointer-events-none absolute inset-0 opacity-0",
                              "transition-opacity duration-200",
                              "group-hover:opacity-100",
                              "z-0",
                            ].join(" ")}
                            aria-hidden="true"
                          >
                            <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_14%_20%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.06)_42%,rgba(255,255,255,0)_72%)]" />
                            <span className="absolute inset-0 ring-1 ring-white/14" />
                          </span>

                          <span
                            className={[
                              "pointer-events-none absolute inset-0 opacity-0",
                              "transition-[opacity,transform] duration-200",
                              "z-0",
                              isActive
                                ? "opacity-100 scale-[1.01]"
                                : "opacity-0 scale-100",
                            ].join(" ")}
                            aria-hidden="true"
                          >
                            <span className="absolute inset-0 bg-linear-to-r from-cyan-400/14 via-blue-500/10 to-violet-500/12" />
                            <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_12%_20%,rgba(255,255,255,0.34)_0%,rgba(255,255,255,0.10)_42%,rgba(255,255,255,0)_72%)]" />
                            <span className="absolute inset-0 ring-1 ring-white/22" />
                          </span>
                        </button>

                        {idx !== answers.length - 1 ? (
                          <div className="h-px bg-linear-to-r from-transparent via-slate-900/10 to-transparent" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="itn-quiz-gap mt-6 flex justify-center sm:mt-8 lg:mt-10">
                  <Button
                    size="lg"
                    disabled={!canGoNext}
                    className={[
                      "group relative h-12 min-w-55 sm:min-w-65 rounded-2xl",
                      canGoNext
                        ? "bg-blue-600 text-white shadow-xl shadow-blue-600/20 hover:bg-blue-600/90"
                        : "cursor-not-allowed bg-slate-900/10 text-slate-500 shadow-none hover:bg-slate-900/10",
                    ].join(" ")}
                    onClick={() => {
                      if (!canGoNext) return;
                      next();
                    }}
                  >
                    <span className="relative z-10 text-base font-semibold">
                      Далі →
                    </span>

                    {canGoNext ? (
                      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                        <span className="absolute -left-24 top-0 h-full w-40 rotate-12 bg-white/25 blur-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                      </span>
                    ) : null}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden flex-1 lg:block" />
      </div>

      <div className="pointer-events-none absolute right-2 top-1/2 z-0 hidden -translate-y-1/2 lg:block lg:right-20">
        <div className="absolute -inset-24 -z-10 rounded-full bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.35)_0%,rgba(99,102,241,0.18)_45%,rgba(168,85,247,0.12)_70%,rgba(255,255,255,0)_100%)] blur-3xl" />
        <div className="absolute -inset-28 -z-10 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.07)_35%,rgba(255,255,255,0)_72%)] blur-2xl" />

        <div className="itn-mascot-wrap">
          <img
            src={mascotSrc}
            alt="Айтінатор"
            className="itn-mascot h-[74dvh] max-h-195 w-auto select-none object-contain md:h-[88dvh] md:max-h-215 lg:h-[96dvh] lg:max-h-230"
            draggable={false}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setDebugOpen((v) => !v)}
        aria-pressed={debugOpen}
        aria-label={debugOpen ? "Закрити дебаггер" : "Відкрити дебаггер"}
        className={[
          "fixed bottom-16 left-4 z-50",
          "h-10 w-10 rounded-lg",
          "bg-white text-slate-900",
          "cursor-pointer",
          "shadow-[0_18px_50px_-30px_rgba(0,0,0,0.55)]",
          "transition-[transform,background-color,box-shadow] duration-200 ease-out",
          "hover:-translate-y-px hover:bg-white/95 hover:shadow-[0_22px_60px_-34px_rgba(0,0,0,0.65)]",
          "active:translate-y-0",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
        ].join(" ")}
      >
        <span className="inline-flex h-full w-full items-center justify-center text-sm font-bold">
          i
        </span>
      </button>

      {debugOpen ? <DebugPanel logs={debugLogs} /> : null}
    </section>
  );
}
