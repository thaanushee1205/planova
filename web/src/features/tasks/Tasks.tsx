import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, ArchiveRestore, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type Status, type Task } from "../../api";
import { usePlanner } from "../../planner";
import { Card, Empty, Scene } from "../../ui/bits";
import { CalendarView } from "../calendar/Calendar";
import TaskRow, { QuickAdd, TaskMeta } from "./TaskRow";

const rank = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3, NONE: 4 };
const sorts: Record<string, (a: Task, b: Task) => number> = {
  due: (a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || (a.time ?? "99").localeCompare(b.time ?? "99"),
  priority: (a, b) => rank[a.priority] - rank[b.priority],
  title: (a, b) => a.title.localeCompare(b.title),
  created: (a, b) => b.createdAt.localeCompare(a.createdAt),
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
};
const columns: [Status, string][] = [["TODO", "To do"], ["IN_PROGRESS", "In progress"], ["DONE", "Completed"]];

export default function Tasks() {
  const { tasks, archived, projects, today, run, save, edit, remove } = usePlanner();
  const [params, setParams] = useSearchParams();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const get = (key: string, fallback = "") => params.get(key) ?? fallback;
  const set = (key: string, value: string) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); setParams(next, { replace: true }); setPicked(new Set()); };
  const view = get("view", "list");
  const inArchive = get("archive") === "1";
  const tags = [...new Set(tasks.flatMap((t) => t.tags.split(",").map((x) => x.trim()).filter(Boolean)))].sort();
  const q = get("q").toLowerCase();
  const shown = (inArchive ? archived : tasks)
    .filter((t) =>
      (!q || [t.title, t.description, t.notes, t.tags].join(" ").toLowerCase().includes(q)) &&
      (!get("status") || t.status === get("status")) &&
      (!get("priority") || t.priority === get("priority")) &&
      (!get("project") || t.projectId === get("project")) &&
      (!get("tag") || t.tags.split(",").map((x) => x.trim()).includes(get("tag"))) &&
      (!get("due") || (get("due") === "today" ? t.date === today : get("due") === "overdue" ? !t.done && !!t.date && t.date < today : get("due") === "upcoming" ? !!t.date && t.date > today : !t.date)))
    .sort((a, b) => Number(a.done) - Number(b.done) || sorts[get("sort", "due")](a, b));
  const chosen = shown.filter((t) => picked.has(t.id));
  const bulk = async (action: string, value?: string) => {
    if (await run(() => api("/tasks/bulk", "POST", { ids: chosen.map((t) => t.id), action, value }))) setPicked(new Set());
  };
  const select = (label: string, key: string, options: [string, string][]) => (
    <select className="field" aria-label={label} value={get(key, options[0][0])} onChange={(e) => set(key, e.target.value)}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  const pick = (t: Task) => selecting && (
    <input type="checkbox" className="mt-1.5 size-4 flex-none" aria-label={`Select ${t.title}`} checked={picked.has(t.id)}
      onChange={() => { const next = new Set(picked); next.has(t.id) ? next.delete(t.id) : next.add(t.id); setPicked(next); }} />
  );
  const actions = (t: Task) => (
    <span className="flex flex-none flex-wrap justify-end">
      <button className="icon max-sm:hidden" aria-label={`Edit ${t.title}`} onClick={() => edit(t)}><Pencil size={16} /></button>
      <button className="icon" aria-label={`Duplicate ${t.title}`} onClick={() => run(() => api(`/tasks/${t.id}/duplicate`, "POST"))}><Copy size={16} /></button>
      <button className="icon" aria-label={`${t.archivedAt ? "Restore" : "Archive"} ${t.title}`} onClick={() => save(t.id, { archived: !t.archivedAt })}>{t.archivedAt ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button>
      <button className="icon" aria-label={`Delete ${t.title}`} onClick={() => remove([t])}><Trash2 size={16} /></button>
    </span>
  );

  return (
    <>
      <Scene image="lilies" title="Tasks" position="center 60%"><p>Everything you plan to tend, in one place.</p></Scene>
      <div className="flex flex-wrap items-center gap-2">
        <div className="tabs" role="group" aria-label="View">
          {["list", "board", "calendar"].map((v) => <button key={v} aria-pressed={view === v} onClick={() => set("view", v === "list" ? "" : v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
        </div>
        <button className="btn ml-auto" onClick={() => edit({ projectId: get("project") || null })}><Plus size={18} />New task</button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <input className="field col-span-2 sm:col-span-3 lg:col-span-6" type="search" placeholder="Search titles, descriptions, notes and tags" aria-label="Search tasks" value={get("q")} onChange={(e) => set("q", e.target.value)} />
        {select("Status", "status", [["", "Any status"], ...columns])}
        {select("Priority", "priority", [["", "Any priority"], ["URGENT", "Urgent"], ["HIGH", "High"], ["MEDIUM", "Medium"], ["LOW", "Low"], ["NONE", "None"]])}
        {select("Project", "project", [["", "All projects"], ...projects.map((p): [string, string] => [p.id, p.name])])}
        {select("Tag", "tag", [["", "All tags"], ...tags.map((t): [string, string] => [t, "#" + t])])}
        {select("Due", "due", [["", "Any date"], ["today", "Today"], ["overdue", "Overdue"], ["upcoming", "Upcoming"], ["none", "No date"]])}
        {select("Sort by", "sort", [["due", "Sort: due date"], ["priority", "Sort: priority"], ["title", "Sort: title"], ["created", "Sort: newest"], ["updated", "Sort: last updated"]])}
      </div>
      {view === "list" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn soft" aria-pressed={selecting} onClick={() => { setSelecting(!selecting); setPicked(new Set()); }}>{selecting ? "Done selecting" : "Select"}</button>
            <button className="btn soft" aria-pressed={inArchive} onClick={() => set("archive", inArchive ? "" : "1")}>{inArchive ? "Back to active tasks" : `Archive (${archived.length})`}</button>
            <span className="muted ml-auto text-sm" role="status">{shown.length} {shown.length === 1 ? "task" : "tasks"}</span>
          </div>
          {selecting && (
            <div className="card sticky top-2 z-10 flex flex-wrap items-center gap-2 !p-3">
              <label className="flex items-center gap-2 px-1"><input type="checkbox" className="size-4" checked={!!shown.length && chosen.length === shown.length} onChange={(e) => setPicked(new Set(e.target.checked ? shown.map((t) => t.id) : []))} />All</label>
              <b className="mr-auto">{chosen.length} selected</b>
              <button className="btn soft" disabled={!chosen.length} onClick={() => bulk("complete")}>Complete</button>
              <button className="btn soft" disabled={!chosen.length} onClick={() => bulk("reopen")}>Reopen</button>
              <select className="field" aria-label="Set priority" disabled={!chosen.length} value="" onChange={(e) => bulk("priority", e.target.value)}>
                <option value="" disabled>Priority…</option>{["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"].map((p) => <option key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</option>)}
              </select>
              <select className="field" aria-label="Move to project" disabled={!chosen.length} value="-" onChange={(e) => bulk("project", e.target.value)}>
                <option value="-" disabled>Move to…</option><option value="">No project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button className="btn soft" disabled={!chosen.length} onClick={() => bulk(inArchive ? "restore" : "archive")}>{inArchive ? "Restore" : "Archive"}</button>
              <button className="btn danger" disabled={!chosen.length} onClick={() => remove(chosen)}>Delete</button>
            </div>
          )}
          <Card>
            {!inArchive && <QuickAdd defaults={{ projectId: get("project") || null, date: get("due") === "today" ? today : null }} />}
            {shown.length ? <ul>{shown.map((t) => <TaskRow key={t.id} t={t} lead={pick(t)} actions={actions(t)} />)}</ul>
              : <Empty>{inArchive ? "The archive is empty." : tasks.length ? "No tasks match these filters." : "No tasks yet. Plant your first one above."}</Empty>}
          </Card>
        </>
      )}
      {view === "board" && (
        <div className="grid items-start gap-3 md:grid-cols-3">
          {columns.map(([status, label]) => {
            const mine = shown.filter((t) => t.status === status);
            return (
              <section key={status} className="card flex min-h-40 flex-col gap-2 !p-3" aria-label={label} onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const t = tasks.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (t && t.status !== status) save(t.id, { status }); }}>
                <h2 className="text-lg">{label} <span className="muted text-sm">{mine.length}</span></h2>
                {mine.map((t) => (
                  <article key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="lift flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-3">
                    <button className="text-left font-semibold break-words" onClick={() => edit(t)}>{t.title}</button>
                    <TaskMeta t={t} />
                    <select className="field" aria-label={`Move ${t.title}`} value={t.status} onChange={(e) => save(t.id, { status: e.target.value })}>{columns.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
                  </article>
                ))}
                {!mine.length && <p className="muted p-2 text-sm">Drop a task here.</p>}
              </section>
            );
          })}
        </div>
      )}
      {view === "calendar" && <CalendarView tasks={shown} />}
    </>
  );
}
