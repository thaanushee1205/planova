import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { usePlanner } from "../../planner";
import { Card, Empty, Scene } from "../../ui/bits";
import { QuickAdd, TaskList } from "../tasks/TaskRow";
import { areas } from "./areas";
import Assistant from "./Assistant";
import { Documents, Money, Records } from "./Manage";
import Progress from "./Progress";
import PrivateJournal from "./PrivateJournal";
import Studio from "./Studio";
import { Books, Journal, Wellness } from "./Wellbeing";

export default function LifePlanner() {
  const { area } = useParams();
  const [params, setParams] = useSearchParams();
  const { tasks, today, run } = usePlanner();

  if (!area) {
    return (
      <>
        <Scene image="koi" title="Life Planner" position="center 60%"><p>Tend each part of your life in its own corner of the pond.</p></Scene>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((a) => {
            const open = tasks.filter((t) => t.area === a.key && !t.done).length;
            return (
              <Link key={a.key} to={`/life/${a.key}`} className="scene lift !min-h-40" style={{ backgroundImage: `url(/scenes/${a.image}.webp)` }}>
                <div><h2 className="text-2xl">{a.name}</h2><p className="text-sm">{a.blurb}</p><p className="text-sm font-bold">{open} open {open === 1 ? "task" : "tasks"}</p></div>
              </Link>
            );
          })}
        </div>
        <h2 className="text-2xl">Your progress</h2>
        <Progress tasks={tasks} today={today} />
      </>
    );
  }
  const found = areas.find((a) => a.key === area);
  if (!found) return <Navigate to="/life" replace />;

  // each area keeps its tools from the earlier version
  const tools: Record<string, [string, string, JSX.Element][]> = {
    work: [["jobs", "Job search", <Records page="work" today={today} />], ["invoices", "Invoices", <Records page="business" today={today} />], ["studio", "Content studio", <Studio today={today} />]],
    personal: [["journal", "Private journal", <PrivateJournal />], ["synced", "Account journal", <Journal today={today} />], ["documents", "Documents", <Documents today={today} />], ["assistant", "Assistant", <Assistant tasks={tasks} today={today} run={run} />]],
    finance: [["money", "Money and bills", <Money today={today} />]],
    health: [["wellness", "Wellness", <Wellness key={today} today={today} />]],
    home: [["chores", "Routines", <Records page="home-care" today={today} />]],
    learning: [["reading", "Reading", <Books />]],
    social: [["trips", "Trips", <Records page="travel" today={today} />]],
  };
  const list = tools[area];
  const tool = list.find(([key]) => key === params.get("tool")) ?? list[0];
  const mine = tasks.filter((t) => t.area === area).sort((a, b) => Number(a.done) - Number(b.done));
  return (
    <>
      <Scene image={found.image} title={found.name}><p>{found.blurb}</p></Scene>
      <nav className="tabs self-start" aria-label="Life areas">
        <Link to="/life">All areas</Link>
        {areas.map((a) => <Link key={a.key} to={`/life/${a.key}`} className={a.key === area ? "active" : ""} aria-current={a.key === area ? "page" : undefined}>{a.name}</Link>)}
      </nav>
      <Card title={`${found.name} tasks`}>
        <QuickAdd key={area} defaults={{ area }} placeholder={`Add a ${found.name.toLowerCase()} task`} />
        {mine.length ? <TaskList tasks={mine} /> : <Empty>No tasks in this area yet.</Empty>}
      </Card>
      {list.length > 1 && (
        <div className="tabs self-start" role="group" aria-label="Tools">
          {list.map(([key, label]) => <button key={key} aria-pressed={tool[0] === key} onClick={() => setParams({ tool: key }, { replace: true })}>{label}</button>)}
        </div>
      )}
      <div key={area + tool[0]} className="flex min-w-0 flex-col gap-4">{tool[2]}</div>
    </>
  );
}
