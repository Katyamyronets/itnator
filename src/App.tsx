import { AppProviders } from "@/app/providers";
import { AppRouter } from "@/app/router";
import { AppBootstrap } from "@/app/bootstrap";

export default function App() {
  return (
    <AppProviders>
      <AppBootstrap>
        <AppRouter />
      </AppBootstrap>
    </AppProviders>
  );
}
