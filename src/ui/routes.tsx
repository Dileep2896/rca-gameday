import { lazy, Suspense } from "react";
import { Routes, Route, Link } from "react-router-dom";
const Console = lazy(() => import("./pages/Console"));
const Bench = lazy(() => import("./pages/Bench"));
const Story = lazy(() => import("./pages/Story"));
export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <main className="loading-state">
          <span className="loading-pulse" />
          Preparing the evidence…
        </main>
      }
    >
      <Routes>
        <Route path="/" element={<Console />} />
        <Route path="/bench" element={<Bench />} />
        <Route path="/story" element={<Story />} />
        <Route
          path="*"
          element={
            <main className="empty-state">
              <h1>That page isn’t in this replay.</h1>
              <Link className="button primary" to="/">
                Open the console
              </Link>
            </main>
          }
        />
      </Routes>
    </Suspense>
  );
}
