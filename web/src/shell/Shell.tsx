import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Dumbbell, Utensils, BookHeart, HeartPulse, Library, Wallet, CalendarDays, Compass, Folder, Home, ListChecks, LogOut, Menu, NotebookPen, PanelLeftClose, PanelLeftOpen, Repeat, Settings, Sun, Target } from "lucide-react";
import { Modal } from "../ui/Modal";
import Logo from "../ui/Logo";
import ThemeSwitch from "./ThemeSwitch";
import Confetti from "./Confetti";

export const nav = [
  ["/", "Overview", Home], ["/my-day", "My Day", Sun], ["/tasks", "Tasks", ListChecks], ["/projects", "Projects", Folder], ["/calendar", "Calendar", CalendarDays],
  ["/habits", "Habits", Repeat], ["/goals", "Goals", Target], ["/notes", "Notes", NotebookPen], ["/life", "Life Planner", Compass],
  ["/food", "Food", Utensils], ["/workouts", "Workouts", Dumbbell], ["/life/health", "Body and health", HeartPulse], ["/life/personal", "Journal", BookHeart], ["/life/learning", "Bookshelf", Library], ["/life/finance", "Budget", Wallet], ["/settings", "Settings", Settings],
] as const;
const mobile = ["/", "/my-day", "/tasks", "/calendar"];

export default function Shell({ onOut, children }: { onOut: () => void; children: ReactNode }) {
  const [small, setSmall] = useState(() => localStorage.getItem("sidebar") === "small");
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { localStorage.setItem("sidebar", small ? "small" : "wide"); }, [small]);
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${isActive ? "bg-[var(--lavender)] text-[#2f2746] font-bold" : "hover:bg-[color-mix(in_srgb,var(--sage)_40%,transparent)]"}`;
  // tablets always get the narrow rail; desktops choose
  const wide = small ? "hidden" : "hidden lg:inline";
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">Skip to content</a>
      <aside className={`sticky top-0 hidden h-dvh flex-none flex-col gap-1 overflow-y-auto border-r border-[var(--line)] bg-[var(--card)] p-3 transition-[width] duration-300 md:flex ${small ? "w-[4.75rem]" : "w-[4.75rem] lg:w-60"}`}>
        <div className="flex items-center gap-2 px-1.5 pt-1 pb-4"><Logo /><span className={`${wide} text-xl tracking-[0.14em]`} style={{ fontFamily: "Fraunces Variable" }}>PLANOVA<span className="muted block text-xs tracking-normal">2027 Planner</span></span></div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === "/" || to === "/life"} className={link} title={label}><Icon size={20} className="flex-none" /><span className={wide}>{label}</span><span className={small ? "sr-only" : "sr-only lg:hidden"}>{label}</span></NavLink>)}
        </nav>
        <div className="mt-auto flex flex-col gap-1 pt-3">
          <p className={`${small ? "hidden" : "hidden lg:block"} muted px-3 pb-2 text-sm italic`}>Make space for the life you’re creating.</p>
          <button className="hidden items-center gap-3 rounded-xl px-3 py-2.5 lg:flex" onClick={() => setSmall(!small)} aria-label={small ? "Expand sidebar" : "Collapse sidebar"}>
            {small ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}<span className={wide}>Collapse</span>
          </button>
          <button className="flex items-center gap-3 rounded-xl px-3 py-2.5" onClick={onOut} aria-label="Sign out"><LogOut size={20} /><span className={wide}>Sign out</span></button>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 px-4 pt-4 pb-28 sm:px-6 md:pb-10 lg:px-10 lg:pt-8">
        <div key={pathname} className="page mx-auto flex max-w-6xl flex-col gap-5"><ThemeSwitch /><Confetti />{children}</div>
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-[var(--line)] bg-[var(--card)] px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden">
        {nav.filter(([to]) => mobile.includes(to)).map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex min-w-16 flex-col items-center rounded-xl py-1.5 text-xs ${isActive ? "bg-[var(--lavender)] text-[#2f2746] font-bold" : ""}`}><Icon size={20} />{label}</NavLink>
        ))}
        <button className="flex min-w-16 flex-col items-center py-1.5 text-xs" onClick={() => setMore(true)} aria-haspopup="dialog"><Menu size={20} />More</button>
      </nav>
      {more && (
        <Modal title="More" onClose={() => setMore(false)}>
          <nav className="grid grid-cols-2 gap-2">
            {nav.filter(([to]) => !mobile.includes(to)).map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === "/life"} className={link}><Icon size={20} />{label}</NavLink>)}
          </nav>
          <button className="btn soft" onClick={onOut}><LogOut size={18} />Sign out</button>
        </Modal>
      )}
    </div>
  );
}
