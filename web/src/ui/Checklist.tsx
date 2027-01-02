import { X } from "lucide-react";
import { api } from "../api";
import { submit, useData } from "./data";

type Item = { id: string; title: string; done: boolean };

export default function Checklist({ kind, parentId, onChange }: { kind: "subtasks" | "milestones"; parentId: string; onChange?: () => void }) {
  const { data, run, status } = useData<Item[]>(`/life/${kind}/${parentId}`);
  const change = async (work: () => Promise<unknown>) => { const ok = await run(work); if (ok) onChange?.(); return ok; };
  const noun = kind === "subtasks" ? "subtask" : "milestone";
  return (
    <div className="flex flex-col gap-1">
      {status}
      {data?.map((i) => (
        <div key={i.id} className="flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2">
            <input type="checkbox" className="size-4 flex-none" checked={i.done} onChange={() => change(() => api(`/life/${kind}/${i.id}`, "PATCH", { done: !i.done }))} />
            <span className={i.done ? "muted line-through" : ""}>{i.title}</span>
          </label>
          <button type="button" className="icon" aria-label={`Remove ${i.title}`} onClick={() => change(() => api(`/life/${kind}/${i.id}`, "DELETE"))}><X size={16} /></button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => submit(e, (f) => change(() => api(`/life/${kind}/${parentId}`, "POST", f)))}>
        <input className="field flex-1" name="title" placeholder={`Add a ${noun}`} aria-label={`New ${noun}`} required maxLength={200} />
        <button className="btn soft">Add</button>
      </form>
    </div>
  );
}
