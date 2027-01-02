import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { logout, refresh } from "./api";
import { forget } from "./theme";
import { PlannerProvider, usePlanner } from "./planner";
import Shell from "./shell/Shell";
import Auth from "./features/auth/Auth";
import Home from "./features/home/Home";
import MyDay from "./features/myday/MyDay";
import Tasks from "./features/tasks/Tasks";
import Projects from "./features/projects/Projects";
import Calendar from "./features/calendar/Calendar";
import Habits from "./features/habits/Habits";
import Goals from "./features/goals/Goals";
import Workouts from "./features/workouts/Workouts";
import Food from "./features/food/Food";
import Notes from "./features/notes/Notes";
import Life from "./features/life/LifePlanner";
import Settings from "./features/settings/Settings";

// addresses from the earlier version keep working
const moved: Record<string, string> = {
  "/inbox": "/tasks?due=none", "/wellness": "/life/health", "/journal": "/life/personal", "/documents": "/life/personal?tool=documents",
  "/assistant": "/life/personal?tool=assistant", "/reading": "/life/learning", "/money": "/life/finance", "/work": "/life/work",
  "/business": "/life/work?tool=invoices", "/studio": "/life/work?tool=studio", "/home-care": "/life/home", "/travel": "/life/social", "/progress": "/life",
};

function Pages({ onOut }: { onOut: () => void }) {
  const { loading } = usePlanner();
  return (
    <Shell onOut={onOut}>
      {loading ? <p className="muted">Loading your plans…</p> : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/my-day" element={<MyDay />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/workouts" element={<Workouts />} />
          <Route path="/food" element={<Food />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/life/:area?" element={<Life />} />
          <Route path="/settings" element={<Settings onOut={onOut} />} />
          {Object.entries(moved).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Shell>
  );
}

export default function App() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  const location = useLocation();
  // offline: open the last signed-in planner from this device
  useEffect(() => {
    refresh().then((n) => { if (!n) forget(); setName(n); })
      .catch(() => setName(JSON.parse(localStorage.getItem("prefs") ?? "null")?.name ?? null));
  }, []);
  if (name === undefined) return null;
  const out = () => logout().then(() => { forget(); setName(null); }).catch(() => alert("Reconnect to sign out."));
  const from: string = (location.state as { from?: string } | null)?.from ?? "/";
  if (!name) {
    return (
      <Routes>
        <Route path="/login" element={<Auth key="in" onDone={setName} />} />
        <Route path="/signup" element={<Auth key="up" isNew onDone={setName} />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location.pathname + location.search }} />} />
      </Routes>
    );
  }
  if (location.pathname === "/login" || location.pathname === "/signup") return <Navigate to={from} replace />;
  return <PlannerProvider name={name}><Pages onOut={out} /></PlannerProvider>;
}
