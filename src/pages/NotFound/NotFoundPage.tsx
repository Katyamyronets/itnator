import { useEffect, useState } from "react";
import notFoundMascot from "@/assets/mascot/NotFound.png";

export function NotFoundPage() {
  const fullText = "404";
  const [text, setText] = useState("");

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const typingSpeed = 520;
    const deletingSpeed = 320;
    const pauseAfterTyping = 2200;
    const pauseAfterDeleting = 900;

    const typeText = (index: number) => {
      if (cancelled) return;

      setText(fullText.slice(0, index));

      if (index < fullText.length) {
        timeoutId = setTimeout(() => typeText(index + 1), typingSpeed);
      } else {
        timeoutId = setTimeout(
          () => deleteText(fullText.length - 1),
          pauseAfterTyping,
        );
      }
    };

    const deleteText = (index: number) => {
      if (cancelled) return;

      setText(fullText.slice(0, index));

      if (index >= 0) {
        timeoutId = setTimeout(() => deleteText(index - 1), deletingSpeed);
      } else {
        timeoutId = setTimeout(() => typeText(1), pauseAfterDeleting);
      }
    };

    typeText(1);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  return (
    <section className="relative min-h-[calc(100dvh-3.5rem-3rem)] overflow-hidden">
      <style>{`
        @keyframes itnEnterUp {
          from { opacity: 0; transform: translateY(12px); filter: blur(0.6px); }
          to   { opacity: 1; transform: translateY(0); filter: blur(0px); }
        }

        @keyframes itnFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        @keyframes itnBlinkCursor {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }

        @media (prefers-reduced-motion: reduce) {
          .itn-anim-enter,
          .itn-anim-fade,
          .itn-cursor {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
            filter: none !important;
          }
        }
      `}</style>

      <div
        className={[
          "mx-auto flex min-h-[calc(100dvh-3.5rem-3rem)] max-w-[1280px] items-center",
          "px-4 sm:px-6 md:px-10",
          "lg:pr-[420px] xl:pr-[520px]",
        ].join(" ")}
      >
        <div className="relative z-10 w-full max-w-[900px]">
          <div className="relative">
            <div
              className="itn-anim-fade pointer-events-none absolute -left-16 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-cyan-400/18 blur-3xl"
              style={{ animation: "itnFadeIn 700ms ease-out both" }}
            />
            <div
              className="itn-anim-fade pointer-events-none absolute left-28 top-10 h-72 w-72 rounded-full bg-violet-500/14 blur-3xl"
              style={{ animation: "itnFadeIn 900ms ease-out 120ms both" }}
            />

            <div className="relative flex flex-col items-start">
              <h1
                className="itn-anim-enter flex items-end text-[160px] font-black leading-[0.9] tracking-[-0.05em] text-slate-900 sm:text-[200px] md:text-[260px] lg:text-[320px] xl:text-[380px]"
                style={{
                  animation:
                    "itnEnterUp 560ms cubic-bezier(0.16, 1, 0.3, 1) both",
                }}
              >
                <span>{text || "\u00A0"}</span>
                <span
                  className="itn-cursor mb-[0.1em] ml-1 inline-block rounded-full bg-slate-900 sm:ml-2"
                  style={{
                    width: "0.02em",
                    minWidth: "2px",
                    height: "0.82em",
                    animation: "itnBlinkCursor 1.1s step-end infinite",
                    boxShadow: "0 0 6px rgba(15,23,42,0.2)",
                  }}
                />
              </h1>

              <p
                className="itn-anim-enter mt-5 whitespace-nowrap text-lg font-medium text-slate-700 sm:text-xl md:text-2xl lg:text-[30px]"
                style={{
                  animation:
                    "itnEnterUp 560ms cubic-bezier(0.16, 1, 0.3, 1) 120ms both",
                }}
              >
                Цю сторінку знайти важче, ніж твою IT-спеціальність
              </p>
            </div>
          </div>
        </div>

        <div className="hidden flex-1 lg:block" />
      </div>

      <div className="pointer-events-none absolute right-2 top-1/2 z-0 hidden -translate-y-1/2 lg:block lg:right-20 xl:right-20 md:right-6">
        <div className="absolute -inset-24 -z-10 rounded-full bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.35)_0%,rgba(99,102,241,0.18)_45%,rgba(168,85,247,0.12)_70%,rgba(255,255,255,0)_100%)] blur-3xl" />
        <div className="absolute -inset-28 -z-10 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.07)_35%,rgba(255,255,255,0)_72%)] blur-2xl" />

        <div className="itn-mascot-wrap">
          <img
            src={notFoundMascot}
            alt="404"
            className="itn-mascot h-[74dvh] max-h-[780px] w-auto select-none object-contain md:h-[88dvh] md:max-h-[860px] lg:h-[96dvh] lg:max-h-[920px]"
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}
