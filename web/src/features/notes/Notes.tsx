import { useState, type FormEvent } from "react";
import { ArrowLeft, Pin, PinOff, Plus } from "lucide-react";
import { api } from "../../api";
import { formatDate } from "../../format";
import { usePlanner } from "../../planner";
import { Delete, useData } from "../../ui/data";
import { Empty } from "../../ui/bits";

type Note = { id: string; title: string; body: string; folder: string; pinned: boolean; createdAt: string; updatedAt: string };

export default function Notes() {
  const { prefs } = usePlanner();
  const { data, run, status } = useData<Note[]>("/life/notes");
  const [open, setOpen] = useState("");
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("");
  const [saved, setSaved] = useState("");
  const folders = [...new Set(data?.map((n) => n.folder).filter(Boolean))].sort();
  const shown = data?.filter((n) => (!folder || n.folder === folder) && (n.title + " " + n.body).toLowerCase().includes(query.toLowerCase())) ?? [];
  const note = data?.find((n) => n.id === open);
  const when = (iso: string) => `${formatDate(new Date(iso).toLocaleDateString("en-CA"), prefs.dateFormat)}, ${new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: prefs.clock === "12" })}`;

  async function create() {
    let made = "";
    if (await run(async () => { made = (await api("/life/notes", "POST", { title: "Untitled note", folder })).id; })) { setOpen(made); setQuery(""); setSaved(""); }
  }
  async function save(form: HTMLFormElement) {
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const now = data?.find((n) => n.id === form.dataset.id);
    const body = { title: f.title.trim() || "Untitled note", body: f.body, folder: f.folder.trim() };
    if (!now || (now.title === body.title && now.body === body.body && now.folder === body.folder)) return;
    setSaved((await run(() => api("/life/notes/" + now.id, "PATCH", body))) ? "Saved" : "Not saved");
  }
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-3xl">Notes</h1>
        <button className="btn" onClick={create}><Plus size={18} />New note</button>
      </header>
      {status}
      <div className="grid items-start gap-4 lg:grid-cols-[19rem_1fr]">
        <div className={`flex min-w-0 flex-col gap-2 ${note ? "max-lg:hidden" : ""}`}>
          <input className="field" type="search" placeholder="Search notes" aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
          {folders.length > 0 && <select className="field" aria-label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)}><option value="">All folders</option>{folders.map((f) => <option key={f}>{f}</option>)}</select>}
          {data && !shown.length && <Empty>{data.length ? "No notes match." : "No notes yet."}</Empty>}
          {shown.map((n) => (
            <button key={n.id} aria-current={n.id === open || undefined} onClick={() => { setOpen(n.id); setSaved(""); }} className={`card !rounded-2xl !p-3 text-left ${n.id === open ? "!bg-[color-mix(in_srgb,var(--lavender)_40%,var(--card))]" : ""}`}>
              <span className="flex items-center gap-1.5 font-semibold">{n.pinned && <Pin size={14} aria-label="Pinned" />}<span className="truncate">{n.title}</span></span>
              <span className="muted block truncate text-sm">{n.body || "Empty"}</span>
              <span className="muted block text-xs">{when(n.updatedAt)}{n.folder && ` · ${n.folder}`}</span>
            </button>
          ))}
        </div>
        {note ? (
          // saving happens when focus leaves a field, and from the button
          <form key={note.id} data-id={note.id} className="card flex flex-col gap-3" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save(e.currentTarget); }} onBlur={(e) => save(e.currentTarget)}>
            <div className="flex items-center gap-1">
              <button type="button" className="icon lg:hidden" aria-label="Back to notes" onClick={() => setOpen("")}><ArrowLeft size={18} /></button>
              <span className="muted flex-1 text-sm" role="status">{saved}</span>
              <button type="button" className="icon" aria-label={note.pinned ? "Unpin note" : "Pin note"} onClick={() => run(() => api("/life/notes/" + note.id, "PATCH", { pinned: !note.pinned }))}>{note.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
              <Delete what={`the note “${note.title}”`} onYes={async () => { if (await run(() => api("/life/notes/" + note.id, "DELETE"))) setOpen(""); }} />
            </div>
            <input className="w-full bg-transparent text-2xl" style={{ fontFamily: "Fraunces Variable" }} name="title" aria-label="Title" defaultValue={note.title} maxLength={200} />
            <input className="field" name="folder" aria-label="Folder name" placeholder="Folder (optional)" defaultValue={note.folder} maxLength={40} list="folders" />
            <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
            <textarea className="min-h-[50dvh] w-full resize-y bg-transparent leading-7" name="body" aria-label="Note" placeholder="Write freely…" defaultValue={note.body} maxLength={50000} />
            <div className="flex flex-wrap items-center gap-2"><span className="muted flex-1 text-xs">Created {when(note.createdAt)} · Updated {when(note.updatedAt)}</span><button className="btn">Save note</button></div>
          </form>
        ) : <div className="card max-lg:hidden"><Empty>Choose a note, or start a new one.</Empty></div>}
      </div>
    </>
  );
}
