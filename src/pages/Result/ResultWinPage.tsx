import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";

import { ROUTES } from "@/app/routes";
import homeMascot from "@/assets/mascot/Won.png";
import { Button } from "@/components/ui/button";
import { ANSWER_TO_SCORE, getRanking } from "@/core/scoring/scoring";
import { usePersistQuizResult } from "@/hooks/usePersistQuizResult";
import { loadResultFeedbackStats, saveResultFeedback } from "@/lib/api";
import { getQuestionsCatalog, getSpecialtiesCatalog } from "@/lib/catalog";
import { readStoredQuizResultId } from "@/lib/quizResultSession";
import type {
  FeedbackValue,
  QuizQuestion,
  Specialty,
} from "@/shared/types";
import { useQuizStore, type AnswerValue } from "@/store/quizStore";

function answerLabel(answer: AnswerValue) {
  switch (answer) {
    case "yes":
      return "Так";
    case "rather_yes":
      return "Скоріше так";
    case "idk":
      return "Не знаю";
    case "rather_no":
      return "Скоріше ні";
    case "no":
      return "Ні";
  }
}

type FeedbackChoice = "liked" | "disliked" | null;

type HistogramStatMap = Record<
  string,
  {
    likes: number;
    dislikes: number;
  }
>;

type HistogramRow = Specialty & {
  baseLikes: number;
  baseDislikes: number;
  likes: number;
  dislikes: number;
  likesWidth: number;
  dislikesWidth: number;
  likesBaseWidth: number;
  dislikesBaseWidth: number;
  highlightedSide: "likes" | "dislikes" | null;
};

export function ResultWinPage() {
  const navigate = useNavigate();
  const contentHeight = "h-[calc(100dvh-3.5rem-3rem)]";

  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackChoice, setFeedbackChoice] = useState<FeedbackChoice>(null);
  const [isHistogramVisible, setIsHistogramVisible] = useState(false);
  const [histogramStats, setHistogramStats] = useState<HistogramStatMap>({});
  const [isHistogramLoading, setIsHistogramLoading] = useState(false);
  const [histogramError, setHistogramError] = useState<string | null>(null);

  const reset = useQuizStore((state) => state.reset);
  const outcome = useQuizStore((state) => state.outcome);
  const scores = useQuizStore((state) => state.scores);
  const answeredIds = useQuizStore((state) => state.answeredIds);
  const answersByQuestionId = useQuizStore(
    (state) => state.answersByQuestionId,
  );

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setIsFeedbackOpen(true);
    }, 10000);

    return () => {
      window.clearTimeout(timerId);
    };
  }, []);

  const specialties = useMemo<Specialty[]>(() => getSpecialtiesCatalog(), []);
  const questions = useMemo<QuizQuestion[]>(() => getQuestionsCatalog(), []);

  const resultData = useMemo(() => {
    const ranking = getRanking(scores);
    const topId = ranking[0];
    const top = specialties.find((specialty) => specialty.id === topId) ?? null;

    const influences = answeredIds
      .map((questionId) => {
        const question = questions.find((item) => item.id === questionId);
        const answer = answersByQuestionId[questionId];

        if (!question || !answer || !topId) {
          return null;
        }

        const contribution =
          (ANSWER_TO_SCORE[answer] ?? 0) * (question.weights[topId] ?? 0);

        return {
          id: question.id,
          textUk: question.textUk,
          answerLabel: answerLabel(answer),
          abs: Math.abs(contribution),
        };
      })
      .filter(Boolean) as Array<{
      id: number;
      textUk: string;
      answerLabel: string;
      abs: number;
    }>;

    influences.sort((left, right) => right.abs - left.abs);

    return {
      top,
      topQuestions: influences.slice(0, 3),
    };
  }, [scores, specialties, questions, answeredIds, answersByQuestionId]);

  const histogramRows = useMemo<HistogramRow[]>(() => {
    const focusedSpecialtyId = resultData.top?.id ?? null;

    return specialties
      .filter((specialty) => {
        const specialtyCode = Number(specialty.id);
        return specialtyCode >= 121 && specialtyCode <= 126;
      })
      .map((specialty): HistogramRow => {
        const stats = histogramStats[specialty.id] ?? {
          likes: 0,
          dislikes: 0,
        };

        const shouldHighlight =
          specialty.id === focusedSpecialtyId && feedbackChoice !== null;

        const baseLikes =
          shouldHighlight && feedbackChoice === "liked" && stats.likes > 0
            ? stats.likes - 1
            : stats.likes;

        const baseDislikes =
          shouldHighlight && feedbackChoice === "disliked" && stats.dislikes > 0
            ? stats.dislikes - 1
            : stats.dislikes;

        const highlightedSide: HistogramRow["highlightedSide"] =
          shouldHighlight && feedbackChoice === "liked"
            ? "likes"
            : shouldHighlight && feedbackChoice === "disliked"
              ? "dislikes"
              : null;

        const total = Math.max(stats.likes + stats.dislikes, 1);
        const baseTotal = Math.max(baseLikes + baseDislikes, 1);

        return {
          ...specialty,
          baseLikes,
          baseDislikes,
          likes: stats.likes,
          dislikes: stats.dislikes,
          likesWidth: (stats.likes / total) * 100,
          dislikesWidth: (stats.dislikes / total) * 100,
          likesBaseWidth: (baseLikes / baseTotal) * 100,
          dislikesBaseWidth: (baseDislikes / baseTotal) * 100,
          highlightedSide,
        };
      });
  }, [feedbackChoice, histogramStats, resultData.top?.id, specialties]);

  usePersistQuizResult({
    outcome: "win",
    topSpecialtyId: resultData.top?.id ?? null,
    answeredIds,
    answersByQuestionId,
    scores,
  });

  const questionOrderMap = useMemo(() => {
    const map = new Map<number, number>();

    answeredIds.forEach((questionId, index) => {
      map.set(questionId, index + 1);
    });

    return map;
  }, [answeredIds]);

  useEffect(() => {
    if (outcome === "win") {
      return;
    }

    if (outcome === "lose") {
      navigate(ROUTES.resultLose, { replace: true });
      return;
    }

    navigate(ROUTES.quiz, { replace: true });
  }, [navigate, outcome]);

  const openHistogramWithStats = useCallback(async () => {
    setIsHistogramVisible(true);
    setIsHistogramLoading(true);
    setHistogramError(null);

    try {
      const response = await loadResultFeedbackStats({
        fromSpecialtyCode: 121,
        toSpecialtyCode: 126,
      });

      const nextMap = response.items.reduce<HistogramStatMap>((acc, item) => {
        acc[item.specialtyId] = {
          likes: item.likes,
          dislikes: item.dislikes,
        };
        return acc;
      }, {});

      setHistogramStats(nextMap);
    } catch (error) {
      console.error("Failed to load histogram stats:", error);
      setHistogramError("Не вдалося завантажити статистику");
    } finally {
      setIsHistogramLoading(false);
    }
  }, []);

  const closeFeedbackModal = () => {
    setIsFeedbackOpen(false);
  };

  const handleFeedbackSelect = async (
    choice: Exclude<FeedbackChoice, null>,
  ) => {
    setFeedbackChoice(choice);
    setIsFeedbackOpen(false);

    const quizResultId = readStoredQuizResultId();
    if (!quizResultId) return;

    const feedback: FeedbackValue = choice === "liked" ? "liked" : "disliked";

    try {
      await saveResultFeedback({
        quizResultId,
        feedback,
      });

      window.setTimeout(() => {
        void openHistogramWithStats();
      }, 300);
    } catch (error) {
      console.error("Failed to save feedback:", error);
    }
  };

  return (
    <section
      className={["relative", contentHeight, "overflow-hidden"].join(" ")}
    >
      <style>{`
        @keyframes itnCardIn {
          0% { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.985); filter: saturate(0.98) contrast(0.98); }
          65% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: saturate(1.02) contrast(1.01); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: saturate(1) contrast(1); }
        }

        @keyframes itnCardGloss {
          0% { transform: translateX(-120%); opacity: 0; }
          20% { opacity: 0.32; }
          60% { opacity: 0.32; }
          100% { transform: translateX(120%); opacity: 0; }
        }

        @keyframes itnFadeUp {
          from { opacity: 0; transform: translate3d(0, 8px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }

        @keyframes itnFeedbackBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes itnFeedbackModalIn {
          0% { opacity: 0; transform: translate3d(0, 22px, 0) scale(0.96); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }

        @keyframes itnFeedbackPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.025); }
        }

        @keyframes itnHistogramBackdropIn {
          from { opacity: 0; backdrop-filter: blur(0px); }
          to { opacity: 1; backdrop-filter: blur(14px); }
        }

        @keyframes itnHistogramCardIn {
          0% { opacity: 0; transform: translate3d(0, 20px, 0) scale(0.97); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }

        @keyframes itnHistogramBarGrowLeft {
          from { width: var(--bar-start, 0%); }
          to { width: var(--bar-end, 0%); }
        }

        @keyframes itnHistogramBarGrowRight {
          from { width: var(--bar-start, 0%); }
          to { width: var(--bar-end, 0%); }
        }

        @keyframes itnHistogramPlusIn {
          0% { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.9); }
          65% { opacity: 1; transform: translate3d(0, -2px, 0) scale(1.04); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }

        @keyframes itnHistogramHighlightPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(16,185,129,0); }
          50% { box-shadow: 0 0 0 10px rgba(16,185,129,0.12); }
        }

        @keyframes itnHistogramHighlightPulseDislike {
          0%, 100% { box-shadow: 0 0 0 0 rgba(244,63,94,0); }
          50% { box-shadow: 0 0 0 10px rgba(244,63,94,0.12); }
        }

        .itn-card-in {
          opacity: 0;
          transform: translate3d(0, 10px, 0) scale(0.985);
          animation: itnCardIn 700ms cubic-bezier(0.16, 1, 0.3, 1) 80ms forwards;
          will-change: transform, opacity, filter;
        }

        .itn-card-in::after {
          content: "";
          position: absolute;
          inset: -2px;
          pointer-events: none;
          z-index: 0;
          background: linear-gradient(
            110deg,
            transparent 0%,
            rgba(255,255,255,0) 34%,
            rgba(255,255,255,0.18) 45%,
            rgba(255,255,255,0.45) 50%,
            rgba(255,255,255,0.18) 55%,
            rgba(255,255,255,0) 66%,
            transparent 100%
          );
          opacity: 0;
          animation: itnCardGloss 900ms cubic-bezier(0.2, 0.9, 0.2, 1) 260ms forwards;
        }

        .itn-stagger {
          opacity: 0;
          transform: translate3d(0, 8px, 0);
          animation: itnFadeUp 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }

        .itn-feedback-backdrop {
          animation: itnFeedbackBackdropIn 240ms ease-out forwards;
          backdrop-filter: blur(10px);
        }

        .itn-feedback-modal {
          opacity: 0;
          transform: translate3d(0, 22px, 0) scale(0.96);
          animation: itnFeedbackModalIn 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .itn-feedback-badge {
          animation: none;
        }

        .itn-histogram-backdrop {
          animation: itnHistogramBackdropIn 260ms ease-out forwards;
        }

        .itn-histogram-card {
          opacity: 0;
          transform: translate3d(0, 20px, 0) scale(0.97);
          animation: itnHistogramCardIn 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .itn-bar-left,
        .itn-bar-right {
          height: 100%;
          min-width: 0;
          border-radius: 9999px;
        }

        .itn-bar-left {
          margin-left: auto;
          animation: itnHistogramBarGrowLeft 700ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .itn-bar-right {
          animation: itnHistogramBarGrowRight 700ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .itn-plus-badge {
          animation: itnHistogramPlusIn 380ms cubic-bezier(0.16, 1, 0.3, 1) 620ms both;
        }

        .itn-plus-badge-like {
          animation: itnHistogramPlusIn 380ms cubic-bezier(0.16, 1, 0.3, 1) 620ms both,
            itnHistogramHighlightPulse 1400ms ease-in-out 820ms 2;
        }

        .itn-plus-badge-dislike {
          animation: itnHistogramPlusIn 380ms cubic-bezier(0.16, 1, 0.3, 1) 620ms both,
            itnHistogramHighlightPulseDislike 1400ms ease-in-out 820ms 2;
        }

        @media (max-height: 860px) {
          .itn-win-page { padding-top: 16px !important; padding-bottom: 16px !important; }
          .itn-win-card-pad { padding: 24px !important; }
          .itn-win-title { font-size: 36px !important; line-height: 1.15 !important; }
          .itn-win-top-card { padding: 22px !important; }
          .itn-win-question-wrap { margin-top: 14px !important; }
        }

        @media (max-height: 760px) {
          .itn-win-page { padding-top: 12px !important; padding-bottom: 12px !important; }
          .itn-win-card-pad { padding: 20px !important; }
          .itn-win-title { font-size: 32px !important; line-height: 1.12 !important; }
          .itn-win-top-card { padding: 18px !important; }
          .itn-win-top-name { font-size: 22px !important; }
          .itn-win-top-description { font-size: 14px !important; line-height: 1.5 !important; }
          .itn-win-question-item { padding-top: 10px !important; padding-bottom: 10px !important; }
          .itn-win-button { height: 44px !important; }
          .itn-win-actions { padding-top: 12px !important; }
        }

        @media (max-height: 690px) {
          .itn-win-card-pad { padding: 16px !important; }
          .itn-win-title { font-size: 28px !important; line-height: 1.1 !important; margin-top: 12px !important; }
          .itn-win-top-card { padding: 14px !important; }
          .itn-win-top-name { font-size: 20px !important; }
          .itn-win-top-description { font-size: 13px !important; }
          .itn-win-question-title { font-size: 13px !important; }
          .itn-win-question-item { padding-top: 9px !important; padding-bottom: 9px !important; }
          .itn-win-button { height: 42px !important; }
          .itn-win-actions { padding-top: 10px !important; }
        }

        @media (max-height: 620px) {
          .itn-win-scale {
            transform: scale(0.96);
            transform-origin: top left;
          }
        }

        @media (max-height: 580px) {
          .itn-win-scale {
            transform: scale(0.92);
            transform-origin: top left;
          }

          .itn-win-title { font-size: 26px !important; }
        }

        @media (max-height: 540px) {
          .itn-win-scale {
            transform: scale(0.88);
            transform-origin: top left;
          }
        }

        .itn-win-scroll {
          min-height: 0;
          overflow: auto;
          overscroll-behavior: contain;
          padding-right: 2px;
        }

        .itn-win-scroll::-webkit-scrollbar { width: 10px; }
        .itn-win-scroll::-webkit-scrollbar-track { background: rgba(255,255,255,0.06); border-radius: 9999px; }
        .itn-win-scroll::-webkit-scrollbar-thumb { background: rgba(15,23,42,0.12); border-radius: 9999px; }
        .itn-win-scroll::-webkit-scrollbar-thumb:hover { background: rgba(15,23,42,0.18); }

        .itn-histogram-scroll {
          min-height: 0;
          overflow: auto;
          overscroll-behavior: contain;
          padding-right: 6px;
        }

        .itn-histogram-scroll::-webkit-scrollbar { width: 9px; }
        .itn-histogram-scroll::-webkit-scrollbar-track { background: rgba(255,255,255,0.08); border-radius: 9999px; }
        .itn-histogram-scroll::-webkit-scrollbar-thumb { background: rgba(15,23,42,0.14); border-radius: 9999px; }
        .itn-histogram-scroll::-webkit-scrollbar-thumb:hover { background: rgba(15,23,42,0.2); }

        @media (max-width: 768px) {
          .itn-feedback-shell {
            padding-left: 16px !important;
            padding-right: 16px !important;
            align-items: end !important;
          }

          .itn-feedback-modal {
            width: 100% !important;
            max-width: none !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .itn-card-in,
          .itn-stagger,
          .itn-feedback-backdrop,
          .itn-feedback-modal,
          .itn-feedback-badge,
          .itn-histogram-backdrop,
          .itn-histogram-card,
          .itn-bar-left,
          .itn-bar-right,
          .itn-plus-badge,
          .itn-plus-badge-like,
          .itn-plus-badge-dislike {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
            width: var(--bar-end, auto) !important;
          }

          .itn-card-in::after {
            display: none !important;
          }
        }
      `}</style>

      <div
        className={[
          "itn-win-page mx-auto flex h-full",
          "max-w-7xl px-6 py-6 md:px-10",
          "lg:pr-96 xl:pr-96",
        ].join(" ")}
      >
        <div className="itn-win-scale relative z-10 h-full w-full max-w-3xl">
          <div
            className={[
              "itn-card-in relative h-full overflow-hidden rounded-[28px]",
              "border border-white/30 bg-white/22 backdrop-blur-3xl",
              "shadow-[0_50px_140px_-70px_rgba(0,0,0,0.55)]",
              "transition duration-300 ease-out",
              "hover:-translate-y-1 hover:border-white/45",
              "hover:shadow-[0_70px_160px_-90px_rgba(0,0,0,0.75)]",
            ].join(" ")}
          >
            <div
              className={[
                "pointer-events-none absolute inset-0",
                "bg-[radial-gradient(900px_360px_at_25%_16%,rgba(255,255,255,0.60),transparent_60%)]",
                "opacity-0 transition-opacity duration-300 hover:opacity-100",
              ].join(" ")}
              aria-hidden="true"
            />

            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_12%_8%,rgba(255,255,255,0.80)_0%,rgba(255,255,255,0.22)_40%,rgba(255,255,255,0)_70%)]" />
            <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-400/18 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-violet-500/16 blur-3xl" />

            <div className="itn-win-card-pad relative z-10 flex h-full min-h-0 flex-col p-7 md:p-8">
              <div className="itn-win-scroll">
                <div>
                  <div
                    className="itn-stagger inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/18 px-4 py-2 text-sm font-semibold text-slate-900/80"
                    style={{ animationDelay: "170ms" }}
                  >
                    ✅ Айтінатор вгадав
                  </div>

                  <h1
                    className="itn-win-title itn-stagger mt-4 text-3xl font-semibold tracking-tight text-slate-900 md:text-[40px] md:leading-tight"
                    style={{ animationDelay: "230ms" }}
                  >
                    Вітаю! Тобі найбільше підходить:
                  </h1>

                  <div
                    className={[
                      "itn-win-top-card itn-stagger mt-5 rounded-2xl border border-white/30 bg-white/18 p-6 backdrop-blur-2xl",
                      "relative overflow-hidden transition-[transform,background-color,border-color,box-shadow] duration-250 ease-out",
                      "hover:-translate-y-px hover:border-white/45 hover:bg-white/22",
                      "hover:shadow-[0_18px_44px_rgba(0,0,0,0.10)]",
                      "focus-within:-translate-y-px focus-within:border-white/45 focus-within:bg-white/22",
                      "focus-within:shadow-[0_18px_44px_rgba(0,0,0,0.10)]",
                    ].join(" ")}
                    style={{ animationDelay: "290ms" }}
                  >
                    <div
                      className={[
                        "pointer-events-none absolute inset-0",
                        "bg-[radial-gradient(120%_90%_at_14%_20%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.06)_42%,rgba(255,255,255,0)_72%)]",
                        "opacity-0 transition-opacity duration-250 hover:opacity-100",
                      ].join(" ")}
                      aria-hidden="true"
                    />
                    <div className="pointer-events-none absolute inset-0 ring-1 ring-white/0 transition duration-250 hover:ring-white/14" />

                    <div className="relative">
                      <div className="itn-win-top-name text-2xl font-semibold text-slate-900">
                        {resultData.top?.nameUk ?? "—"}
                      </div>
                      <p className="itn-win-top-description mt-3 text-[15px] leading-relaxed text-slate-700/85">
                        {resultData.top?.shortUk ?? "—"}
                      </p>
                    </div>
                  </div>

                  <div className="itn-win-question-wrap mt-6">
                    <div
                      className="itn-win-question-title itn-stagger text-sm font-semibold text-slate-900/80"
                      style={{ animationDelay: "350ms" }}
                    >
                      Питання, які найбільше вплинули на результат
                    </div>

                    <div
                      className="itn-stagger mt-3 overflow-hidden rounded-2xl border border-white/30 bg-white/18 backdrop-blur-2xl"
                      style={{ animationDelay: "410ms" }}
                    >
                      {resultData.topQuestions.map((question, index) => (
                        <div key={question.id}>
                          <div
                            className={[
                              "itn-win-question-item group relative px-6 py-3",
                              "transition-[transform,background-color,box-shadow] duration-220 ease-out",
                              "hover:-translate-y-px hover:bg-white/16",
                              "hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)]",
                            ].join(" ")}
                          >
                            <div className="text-xs font-semibold text-slate-700/60">
                              Питання #
                              {questionOrderMap.get(question.id) ?? "—"}
                            </div>
                            <div className="mt-1 text-[15px] font-semibold text-slate-900/90">
                              {question.textUk}
                            </div>
                            <div className="mt-2 text-xs font-semibold text-slate-700/60">
                              Твоя відповідь:{" "}
                              <span className="text-slate-900/80">
                                {question.answerLabel}
                              </span>
                            </div>

                            <span
                              className={[
                                "pointer-events-none absolute inset-0 opacity-0",
                                "transition-opacity duration-200 group-hover:opacity-100",
                              ].join(" ")}
                              aria-hidden="true"
                            >
                              <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_14%_20%,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.05)_42%,rgba(255,255,255,0)_72%)]" />
                              <span className="absolute inset-0 ring-1 ring-white/12" />
                            </span>
                          </div>

                          {index !== resultData.topQuestions.length - 1 ? (
                            <div className="h-px bg-linear-to-r from-transparent via-slate-900/10 to-transparent" />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="h-5" />
                </div>
              </div>

              <div
                className="itn-win-actions itn-stagger pt-5"
                style={{ animationDelay: "700ms" }}
              >
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button
                    size="lg"
                    className="itn-win-button group relative h-12 min-w-60 rounded-2xl bg-blue-600 px-8 text-white shadow-xl shadow-blue-600/20 hover:bg-blue-600/90"
                    onClick={() => {
                      reset();
                      navigate(ROUTES.quiz);
                    }}
                  >
                    <span className="relative z-10 text-base font-semibold">
                      Спробувати ще раз
                    </span>
                    <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                      <span className="absolute -left-24 top-0 h-full w-40 rotate-12 bg-white/25 blur-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    </span>
                  </Button>

                  <Button
                    asChild
                    size="lg"
                    variant="secondary"
                    className="itn-win-button h-12 rounded-2xl border border-white/25 bg-white/20 shadow-sm backdrop-blur-xl hover:border-white/45 hover:bg-white/32"
                  >
                    <Link to={ROUTES.home}>На головну</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden flex-1 lg:block" />
      </div>

      <div className="pointer-events-none absolute right-2 top-1/2 z-0 hidden -translate-y-1/2 lg:right-20 lg:block">
        <div className="absolute -inset-24 -z-10 rounded-full bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.35)_0%,rgba(99,102,241,0.18)_45%,rgba(168,85,247,0.12)_70%,rgba(255,255,255,0)_100%)] blur-3xl" />
        <div className="absolute -inset-28 -z-10 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.07)_35%,rgba(255,255,255,0)_72%)] blur-2xl" />

        <div className="itn-mascot-wrap">
          <img
            src={homeMascot}
            alt="Айтінатор"
            className="itn-mascot h-[74dvh] max-h-[780px] w-auto select-none object-contain md:h-[88dvh] md:max-h-[860px] lg:h-[96dvh] lg:max-h-[920px]"
            draggable={false}
          />
        </div>
      </div>

      {isFeedbackOpen ? (
        <div className="itn-feedback-backdrop absolute inset-0 z-50 bg-slate-950/22">
          <div className="itn-feedback-shell flex h-full items-center justify-center px-6">
            <div
              className={[
                "itn-feedback-modal relative w-full max-w-2xl overflow-hidden rounded-[28px]",
                "border border-white/35 bg-white/22 backdrop-blur-3xl",
                "shadow-[0_40px_120px_-50px_rgba(15,23,42,0.65)]",
              ].join(" ")}
              role="dialog"
              aria-modal="true"
              aria-labelledby="feedback-modal-title"
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_90%_at_12%_10%,rgba(255,255,255,0.88)_0%,rgba(255,255,255,0.24)_42%,rgba(255,255,255,0)_76%)]" />
              <div className="pointer-events-none absolute -left-20 -top-20 h-48 w-48 rounded-full bg-cyan-400/18 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-violet-500/18 blur-3xl" />

              <button
                type="button"
                onClick={closeFeedbackModal}
                className="absolute right-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/30 text-slate-700 transition hover:bg-white/45 hover:text-slate-900 cursor-pointer"
                aria-label="Закрити вікно оцінки"
              >
                ✕
              </button>

              <div className="relative z-10 p-6 md:p-7">
                <div className="itn-feedback-badge inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/28 px-4 py-2 text-sm font-semibold text-slate-900/80">
                  <span className="text-base leading-none">✨</span>
                  Оціни результат Айтінатора
                </div>

                <h2
                  id="feedback-modal-title"
                  className="mt-4 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 md:text-[32px]"
                >
                  Наскільки тобі сподобався цей результат?
                </h2>

                <p className="mt-3 max-w-md text-[15px] leading-relaxed text-slate-700/85">
                  Твоя оцінка допоможе нам покращити точність рекомендацій та
                  зробити Айтінатор ще кориснішим для майбутніх користувачів.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleFeedbackSelect("liked")}
                    className={[
                      "group relative overflow-hidden rounded-2xl border px-5 py-5 text-left backdrop-blur-2xl",
                      "transition-[transform,background-color,border-color,box-shadow] duration-250 ease-out",
                      "hover:-translate-y-px hover:shadow-[0_18px_44px_rgba(0,0,0,0.10)]",
                      feedbackChoice === "liked"
                        ? "border-emerald-400/45 bg-emerald-400/12 shadow-[0_16px_40px_rgba(16,185,129,0.18)]"
                        : "border-white/30 bg-white/18 hover:border-white/45 hover:bg-white/24",
                    ].join(" ")}
                  >
                    <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-250 group-hover:opacity-100">
                      <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_16%_16%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.06)_40%,rgba(255,255,255,0)_72%)]" />
                    </span>

                    <div className="relative flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/40 text-2xl shadow-sm">
                        👍
                      </div>
                      <div>
                        <div className="text-base font-semibold text-slate-900">
                          Так, сподобався
                        </div>
                        <div className="mt-1 text-sm text-slate-700/75">
                          Результат виглядає влучним
                        </div>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFeedbackSelect("disliked")}
                    className={[
                      "group relative overflow-hidden rounded-2xl border px-5 py-5 text-left backdrop-blur-2xl",
                      "transition-[transform,background-color,border-color,box-shadow] duration-250 ease-out",
                      "hover:-translate-y-px hover:shadow-[0_18px_44px_rgba(0,0,0,0.10)]",
                      feedbackChoice === "disliked"
                        ? "border-rose-400/45 bg-rose-400/12 shadow-[0_16px_40px_rgba(244,63,94,0.16)]"
                        : "border-white/30 bg-white/18 hover:border-white/45 hover:bg-white/24",
                    ].join(" ")}
                  >
                    <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-250 group-hover:opacity-100">
                      <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_16%_16%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.06)_40%,rgba(255,255,255,0)_72%)]" />
                    </span>

                    <div className="relative flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/40 text-2xl shadow-sm">
                        👎
                      </div>
                      <div>
                        <div className="text-base font-semibold text-slate-900">
                          Не дуже
                        </div>
                        <div className="mt-1 text-sm text-slate-700/75">
                          Очікував інший результат
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {isHistogramVisible && feedbackChoice !== null ? (
        <div className="itn-histogram-backdrop absolute inset-0 z-60 bg-slate-950/26 px-5 py-6 md:px-10 md:py-8">
          <div className="mx-auto flex h-full max-w-5xl items-center justify-center">
            <div
              className={[
                "itn-histogram-card relative flex h-full max-h-[min(46rem,calc(100dvh-5rem))] w-full flex-col overflow-hidden rounded-[32px]",
                "border border-white/40 bg-white/78 backdrop-blur-3xl",
                "shadow-[0_50px_140px_-70px_rgba(15,23,42,0.6)]",
              ].join(" ")}
              role="dialog"
              aria-modal="true"
              aria-labelledby="histogram-title"
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_85%_at_12%_8%,rgba(255,255,255,0.96)_0%,rgba(255,255,255,0.48)_36%,rgba(255,255,255,0)_76%)]" />
              <div className="pointer-events-none absolute -left-14 -top-14 h-44 w-44 rounded-full bg-cyan-400/14 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-violet-500/14 blur-3xl" />

              <button
                type="button"
                onClick={() => setIsHistogramVisible(false)}
                className="absolute right-5 top-5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/45 bg-white/70 text-slate-700 transition hover:bg-white hover:text-slate-900 cursor-pointer"
                aria-label="Закрити гістограму"
              >
                ✕
              </button>

              <div className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-6 pt-7 md:px-8 md:pb-8 md:pt-8">
                <div className="pr-12">
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/45 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                    Результати оцінок
                  </div>

                  <h3
                    id="histogram-title"
                    className="mt-4 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 md:text-[34px]"
                  >
                    Відношення лайків і дизлайків за спеціальностями
                  </h3>

                  <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-700/85 md:text-base">
                    Твоя оцінка щойно врахована в розподілі. Для поточної
                    спеціальності видно, як вона змінила відповідний стовпець.
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-5 text-sm font-semibold text-slate-700/80">
                  <div className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-emerald-400" />
                    Лайки
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-rose-400" />
                    Дизлайки
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/50 bg-white/55 px-3 py-1.5 text-xs md:text-sm">
                    Поточна спеціальність: {resultData.top?.id ?? "—"} —{" "}
                    {resultData.top?.nameUk ?? "—"}
                  </div>
                </div>

                <div className="itn-histogram-scroll mt-6 min-h-0 flex-1 pr-1">
                  {isHistogramLoading ? (
                    <div className="flex h-full min-h-56 items-center justify-center rounded-[28px] border border-slate-900/8 bg-white/50 text-center">
                      <div>
                        <div className="text-base font-semibold text-slate-900">
                          Завантаження статистики...
                        </div>
                        <div className="mt-2 text-sm text-slate-600/80">
                          Отримуємо актуальні оцінки з бази даних
                        </div>
                      </div>
                    </div>
                  ) : histogramError ? (
                    <div className="flex h-full min-h-56 items-center justify-center rounded-[28px] border border-rose-200/60 bg-rose-50/70 text-center">
                      <div>
                        <div className="text-base font-semibold text-rose-700">
                          {histogramError}
                        </div>
                        <div className="mt-2 text-sm text-rose-600/80">
                          Спробуй відкрити гістограму ще раз трохи пізніше
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {histogramRows.map((row, index) => {
                        const isLikeHighlighted =
                          row.highlightedSide === "likes";
                        const isDislikeHighlighted =
                          row.highlightedSide === "dislikes";

                        const likeBarStyle = {
                          animationDelay: `${140 + index * 70}ms`,
                          width: `${row.likesWidth}%`,
                          ["--bar-start" as string]: `${row.likesBaseWidth}%`,
                          ["--bar-end" as string]: `${row.likesWidth}%`,
                        } as CSSProperties;

                        const dislikeBarStyle = {
                          animationDelay: `${140 + index * 70}ms`,
                          width: `${row.dislikesWidth}%`,
                          ["--bar-start" as string]: `${row.dislikesBaseWidth}%`,
                          ["--bar-end" as string]: `${row.dislikesWidth}%`,
                        } as CSSProperties;

                        return (
                          <div
                            key={row.id}
                            className={[
                              "rounded-[28px] border border-slate-900/8 bg-white/60 p-4 md:p-5",
                              "shadow-[0_18px_40px_rgba(15,23,42,0.06)]",
                              row.highlightedSide
                                ? "ring-1 ring-blue-400/25"
                                : "",
                            ].join(" ")}
                          >
                            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                              <div>
                                <div className="text-base font-semibold text-slate-900 md:text-lg">
                                  {row.id} — {row.nameUk}
                                </div>
                                <div className="mt-1 text-sm text-slate-600/80">
                                  {row.shortUk}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-xs font-semibold md:min-w-68 md:text-sm">
                                <div className="rounded-2xl bg-emerald-400/10 px-3 py-2 text-slate-800">
                                  <div className="flex items-center justify-between gap-3">
                                    <span>Лайки</span>
                                    <span className="flex items-center gap-2 text-slate-900">
                                      {row.likes}
                                      {isLikeHighlighted ? (
                                        <span className="itn-plus-badge-like rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-lg shadow-emerald-500/25 md:text-xs">
                                          +1
                                        </span>
                                      ) : null}
                                    </span>
                                  </div>
                                </div>
                                <div className="rounded-2xl bg-rose-400/10 px-3 py-2 text-slate-800">
                                  <div className="flex items-center justify-between gap-3">
                                    <span>Дизлайки</span>
                                    <span className="flex items-center gap-2 text-slate-900">
                                      {row.dislikes}
                                      {isDislikeHighlighted ? (
                                        <span className="itn-plus-badge-dislike rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-lg shadow-rose-500/25 md:text-xs">
                                          +1
                                        </span>
                                      ) : null}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)] items-center gap-3 md:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)] md:gap-4">
                              <div className="relative h-5 rounded-full bg-emerald-100/80 px-1 py-1">
                                <div
                                  className="itn-bar-left h-full bg-linear-to-l from-emerald-400 to-emerald-500"
                                  style={likeBarStyle}
                                />
                              </div>

                              <div className="rounded-full border border-white/55 bg-white/70 px-2 py-1 text-center text-xs font-bold text-slate-600 md:text-sm">
                                vs
                              </div>

                              <div className="relative h-5 rounded-full bg-rose-100/80 px-1 py-1">
                                <div
                                  className="itn-bar-right h-full bg-linear-to-r from-rose-400 to-rose-500"
                                  style={dislikeBarStyle}
                                />
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-[88px_88px_88px] items-center justify-center gap-3 text-[11px] font-semibold md:grid-cols-[120px_104px_120px] md:gap-4 md:text-xs">
                              <div className="text-emerald-600 text-right whitespace-nowrap">
                                {isLikeHighlighted ? (
                                  <>
                                    {row.baseLikes}
                                    <span className="itn-plus-badge ml-1">
                                      → {row.likes}
                                      <span className="ml-1 inline-flex items-center rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                        +1
                                      </span>
                                    </span>
                                  </>
                                ) : (
                                  row.likes
                                )}
                              </div>

                              <div className="relative h-2 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="absolute left-0 top-0 h-full rounded-full bg-emerald-400 transition-all duration-700"
                                  style={{
                                    width: `${row.likesWidth}%`,
                                  }}
                                />
                                <div
                                  className="absolute right-0 top-0 h-full rounded-full bg-rose-400 transition-all duration-700"
                                  style={{
                                    width: `${row.dislikesWidth}%`,
                                  }}
                                />
                              </div>

                              <div className="text-rose-600 text-left whitespace-nowrap">
                                {isDislikeHighlighted ? (
                                  <>
                                    {row.baseDislikes}
                                    <span className="itn-plus-badge ml-1">
                                      → {row.dislikes}
                                      <span className="ml-1 inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                        +1
                                      </span>
                                    </span>
                                  </>
                                ) : (
                                  row.dislikes
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}