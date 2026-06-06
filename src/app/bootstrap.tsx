import { useEffect, useState, type PropsWithChildren } from "react";

import { loadBootstrap } from "@/lib/api";
import { setQuestionsCatalog, setSpecialtiesCatalog } from "@/lib/catalog";

type BootstrapState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

export function AppBootstrap({ children }: PropsWithChildren) {
  const [state, setState] = useState<BootstrapState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    void loadBootstrap()
      .then((payload) => {
        if (cancelled) return;

        setQuestionsCatalog(payload.questions);
        setSpecialtiesCatalog(payload.specialties);

        setState({ status: "ready" });
      })
      .catch((error) => {
        if (cancelled) return;

        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Не вдалося завантажити дані застосунку",
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[linear-gradient(135deg,#cfeeff_0%,#ece5ff_100%)] px-6">
        <div className="relative rounded-[32px] border border-white/40 bg-white/30 px-10 py-8 text-center shadow-[0_30px_90px_-40px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
          <div className="text-sm font-semibold text-slate-700/70">
            Айтінатор
          </div>

          <div className="mt-3 text-2xl font-semibold text-slate-900">
            Завантажуємо дані…
          </div>

          <div className="mt-6 flex justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
          </div>

          <div className="mt-4 text-sm text-slate-600/70">
            Підтягуємо питання та спеціальності
          </div>

          <div className="pointer-events-none absolute inset-0 rounded-[32px] bg-gradient-to-br from-white/20 to-transparent opacity-60" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
