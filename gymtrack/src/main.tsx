import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router";
import "./styles.css";
import { AppShell } from "@/components/AppShell";
import { ToastProvider } from "@/components/ui";
import { openDb, requestPersistence, seed } from "@/lib/db";
import { initProfiles, timerKey } from "@/lib/profiles";
import { initTimer } from "@/lib/timer";
import Home from "@/screens/Home";
import Plan from "@/screens/Plan";
import PlanEdit from "@/screens/PlanEdit";
import Workout from "@/screens/Workout";
import Exercises from "@/screens/Exercises";
import ExerciseDetail from "@/screens/ExerciseDetail";
import Progress from "@/screens/Progress";
import History from "@/screens/History";
import SessionDetail from "@/screens/SessionDetail";
import Body from "@/screens/Body";
import SettingsScreen from "@/screens/Settings";
import { lazy } from "react";
const DevGallery = import.meta.env.DEV ? lazy(() => import("@/screens/DevGallery")) : null;

const root = createRoot(document.getElementById("root")!);

initProfiles()
  .then(async (p) => {
    initTimer(timerKey(p));
    await seed(openDb(p.dbName), p.preset);
  })
  .catch((e) => console.error("init failed", e))
  .finally(() => {
    void requestPersistence();
    root.render(
      <StrictMode>
        <ToastProvider>
          <HashRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Home />} />
                <Route path="plan" element={<Plan />} />
                <Route path="plan/:id" element={<PlanEdit />} />
                <Route path="workout" element={<Workout />} />
                <Route path="exercises" element={<Exercises />} />
                <Route path="exercises/:id" element={<ExerciseDetail />} />
                <Route path="progress" element={<Progress />} />
                <Route path="history" element={<History />} />
                <Route path="history/:id" element={<SessionDetail />} />
                <Route path="body" element={<Body />} />
                <Route path="settings" element={<SettingsScreen />} />
                {DevGallery && <Route path="dev" element={<DevGallery />} />}
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </HashRouter>
        </ToastProvider>
      </StrictMode>,
    );
  });
