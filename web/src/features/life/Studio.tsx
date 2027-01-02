import { useEffect, useState } from "react";
import { api, file } from "../../api";
import { useData, submit, Delete } from "../../ui/data";

type Post = { id: string; title: string; date: string | null; status: string; details: string };
const stages = ["Idea", "Planned", "Scripting", "Shooting", "Editing", "Ready", "Scheduled", "Published"];
const platforms = ["Instagram", "YouTube", "TikTok", "Pinterest", "Other"];
const fields = ["hook", "concept", "script", "shot list", "props and outfit", "location", "music", "caption", "hashtags", "links", "series", "campaign", "brand partner", "sponsorship fee", "views", "likes", "comments"];
const total = (posts: Post[], key: string) => posts.reduce((n, p) => n + (Number(parse(p.details)[key]) || 0), 0);

function Cover({ id }: { id: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let url = "";
    file(`/life/documents/${id}/file`).then((r) => r.blob()).then((b) => setSrc((url = URL.createObjectURL(b)))).catch(() => setSrc(""));
    return () => URL.revokeObjectURL(url);
  }, [id]);
  return src ? <img src={src} alt="Cover or reference" className="max-h-40 rounded-lg object-cover" /> : null;
}

function Library() {
  const { data, run, status } = useData<Post[]>("/life/records/snippet");
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-xl">Captions and hashtags</h2>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/records", "POST", { kind: "snippet", title: f.title, details: f.details })))}>
        <input className="field" name="title" placeholder="Label" aria-label="Label" required />
        <input className="field flex-1" name="details" placeholder="Caption or hashtag set" aria-label="Caption or hashtag set" maxLength={5000} required />
        <button className="btn">Save</button>
      </form>
      {status}
      {data?.map((s) => (
        <div key={s.id} className="flex flex-wrap gap-3">
          <span className="flex-1"><b>{s.title}</b> {s.details}</span>
          <button className="text-sm underline" onClick={() => navigator.clipboard.writeText(s.details)}>Copy</button>
          <Delete onYes={() => run(() => api("/life/records/" + s.id, "DELETE"))} />
        </div>
      ))}
    </section>
  );
}

const parse = (s: string): Record<string, string> => { try { return JSON.parse(s) ?? {}; } catch { return {}; } };

export function Scheduled({ date }: { date: string }) {
  const { data, status } = useData<Post[]>("/life/records/content");
  const due = data?.filter((p) => p.date === date) ?? [];
  return <>{status}{due.map((p) => <p key={p.id} className="card">{parse(p.details).platform}: {p.title} ({p.status})</p>)}</>;
}

export default function Studio({ today }: { today: string }) {
  const { data, run, status } = useData<Post[]>("/life/records/content");
  const patch = (id: string, body: object) => run(() => api("/life/records/" + id, "PATCH", body));
  const published = data?.filter((p) => p.status === "Published" && p.date?.startsWith(today.slice(0, 7))).length ?? 0;
  return (
    <>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => submit(e, (f) => run(() => api("/life/records", "POST", { kind: "content", title: f.title, date: f.date || null, status: "Idea", details: JSON.stringify({ platform: f.platform }) })))}>
        <input className="field flex-1" name="title" placeholder="Content idea" aria-label="Content idea" required />
        <select className="field" name="platform" aria-label="Platform">{platforms.map((p) => <option key={p}>{p}</option>)}</select>
        <input className="field" type="date" name="date" aria-label="Publish date" />
        <button className="btn">Add idea</button>
      </form>
      <p>{published} published this month. Nothing is posted automatically.</p>
      <p>Published posts: {total(data?.filter((p) => p.status === "Published") ?? [], "views")} views, {total(data?.filter((p) => p.status === "Published") ?? [], "likes")} likes, {total(data?.filter((p) => p.status === "Published") ?? [], "comments")} comments (as you enter them).</p>
      {status}
      <div className="flex items-start gap-3 overflow-x-auto pb-2">
        {stages.map((stage) => (
          <section key={stage} className="card w-64 shrink-0" onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (data?.some((p) => p.id === id)) patch(id, { status: stage }); }}>
            <h2 className="mb-2 text-xl">{stage}</h2>
            {data?.filter((p) => p.status === stage).map((p) => {
              const info = parse(p.details);
              return (
                <article key={p.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)} className="mb-2 flex flex-col gap-2 rounded-lg border p-2">
                  <b>{p.title}</b>
                  <small>{info.platform} {p.date} {info.series}</small>
                  {info.coverId && <Cover id={info.coverId} />}
                  <label className="text-sm">Cover or reference image<input type="file" accept="image/*" className="w-full" onChange={(e) => {
                    const image = e.target.files?.[0];
                    if (image) run(async () => {
                      const doc = await (await file("/life/documents?name=" + encodeURIComponent(image.name), image)).json();
                      await api("/life/records/" + p.id, "PATCH", { details: JSON.stringify({ ...info, coverId: doc.id }) });
                    });
                  }} /></label>
                  <select className="field" aria-label="Stage" value={p.status} onChange={(e) => patch(p.id, { status: e.target.value })}>{stages.map((s) => <option key={s}>{s}</option>)}</select>
                  <details>
                    <summary className="cursor-pointer underline">Plan this post</summary>
                    <form key={p.details + p.date} className="mt-2 flex flex-col gap-2" onSubmit={(e) => {
                      e.preventDefault();
                      const { date, ...rest } = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
                      patch(p.id, { date: date || null, details: JSON.stringify({ platform: info.platform, coverId: info.coverId, ...rest }) });
                    }}>
                      <input className="field" type="date" name="date" defaultValue={p.date ?? ""} aria-label="Publish date" />
                      {fields.map((f) => <textarea key={f} className="field" name={f} defaultValue={info[f]} placeholder={f} aria-label={f} maxLength={1800} />)}
                      <button className="btn">Save plan</button>
                    </form>
                  </details>
                  <Delete onYes={() => run(async () => { await api("/life/records/" + p.id, "DELETE"); if (info.coverId) await api("/life/documents/" + info.coverId, "DELETE").catch(() => {}); })} />
                </article>
              );
            })}
          </section>
        ))}
      </div>
      <Library />
    </>
  );
}
