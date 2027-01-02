import { useEffect, useState, type FormEvent } from "react";
import { api, file } from "../../api";
import { longDate, weekOf } from "../../format";
import { usePlanner } from "../../planner";
import { Bar, Card } from "../../ui/bits";
import { useData } from "../../ui/data";
import Shopping from "./Shopping";
import History from "./History";

type Meal = { id: string; title: string; date: string; status: string; amount: number | null; details: string };
const slots = ["Breakfast", "Lunch", "Dinner", "Snacks"];
const macros = [["protein", "Protein", 60], ["carbs", "Carbs", 250], ["fat", "Fat", 70], ["fibre", "Fibre", 30]] as const;
const read = (m: Meal): Record<string, string> => { try { return JSON.parse(m.details || "{}"); } catch { return {}; } };

// "200 g rice" lines are added together when the name and unit match
function shopping(meals: Meal[]) {
  const list = new Map<string, number>();
  for (const line of meals.flatMap((m) => (read(m).ingredients ?? "").split("\n"))) {
    const found = line.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)?\s*(?:(kg|g|ml|l|cups?|tbsp|tsp)\s+)?(.+)$/);
    if (!found) continue;
    const [, n, unit = "", name] = found;
    const key = `${name}|${unit}`;
    list.set(key, (list.get(key) ?? 0) + Number(n ?? 1));
  }
  return [...list].sort().map(([key, n]) => { const [name, unit] = key.split("|"); return `${n} ${unit} ${name}`; });
}

// shrinks the picture before upload, which also drops the camera's location data
async function upload(photo: File) {
  const image = await createImageBitmap(photo);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't read that photo"))), "image/jpeg", 0.82));
  const saved = await (await file(`/life/documents?name=meal-photo-${Date.now()}.jpg`, blob)).json();
  return saved.id as string;
}
const drop = (id?: string) => id ? api(`/life/documents/${id}`, "DELETE").catch(() => {}) : undefined;

function Photo({ id, name }: { id: string; name: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let link = "", gone = false;
    file(`/life/documents/${id}/file`).then((r) => r.blob()).then((b) => { if (!gone) setUrl((link = URL.createObjectURL(new Blob([b], { type: "image/jpeg" })))); }).catch(() => {});
    return () => { gone = true; URL.revokeObjectURL(link); };
  }, [id]);
  return url ? <img src={url} alt={name} className="h-16 w-16 flex-none rounded-xl object-cover" /> : null;
}

export default function Food() {
  const { today, prefs } = usePlanner();
  const [date, setDate] = useState(today);
  const [editing, setEditing] = useState<Meal | null>(null);
  const { data, run, status } = useData<Meal[]>("/life/records/meal");
  const meals = data ?? [];
  const day = meals.filter((m) => m.date === date);
  const week = weekOf(date, prefs.weekStart);
  const total = (k: string) => day.reduce((n, m) => n + Number(read(m)[k] || 0), 0);
  const old = editing ? read(editing) : {};
  const [goals, setGoals] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem("foodTargets") || "{}"); } catch { return {}; } });
  const setGoal = (k: string, n: number) => { if (n > 0) { const next = { ...goals, [k]: n }; setGoals(next); localStorage.setItem("foodTargets", JSON.stringify(next)); } };

  // a copied meal shares its photo, so delete the file only when no other meal uses it
  const release = (photo: string | undefined, mealId: string) => meals.some((m) => m.id !== mealId && read(m).photo === photo) ? undefined : drop(photo);
  const copy = (m: Meal, to: string) => run(() => api("/life/records", "POST", { kind: "meal", title: m.title, date: to, status: m.status, amount: m.amount, details: JSON.stringify({ ...read(m), fav: "" }) }));
  const favourite = (m: Meal) => (setEditing(null), run(() => api(`/life/records/${m.id}`, "PATCH", { details: JSON.stringify({ ...read(m), fav: read(m).fav ? "" : "yes" }) })));
  const favourites = meals.filter((m) => read(m).fav);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const picked = fields.get("photo") as File;
    fields.delete("photo");
    const { title, status: slot, amount, ...rest } = Object.fromEntries(fields) as Record<string, string>;
    const before = old.photo;
    let added = "";
    const ok = await run(async () => {
      if (picked.size) added = await upload(picked);
      const body = { title, date, status: slot, amount: amount ? Number(amount) : null, details: JSON.stringify({ ...rest, photo: added || before, fav: old.fav }) };
      await (editing ? api(`/life/records/${editing.id}`, "PATCH", body) : api("/life/records", "POST", { ...body, kind: "meal" }));
    });
    if (!ok) { await drop(added); return; }
    if (added) await release(before, editing?.id ?? "");
    form.reset(); setEditing(null);
  }

  return (
    <>
      <header className="card flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-4xl">Food</h1>
        <input type="date" className="field" aria-label="Day" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setEditing(null); } }} />
      </header>
      {status}
      <Card title="Nutrition">
        <p><b className="text-3xl">{day.reduce((n, m) => n + (m.amount ?? 0), 0)}</b> kcal</p>
        <div className="grid gap-3 sm:grid-cols-4">
          {macros.map(([k, label, start]) => {
            const goal = goals[k] ?? start;
            return <div key={k}><p className="text-sm">{label} {total(k)} / {goal} g</p><Bar value={Math.min(total(k), goal)} max={goal} label={label} /><label className="muted text-sm">Target (g) <input type="number" min={1} className="field w-20" aria-label={`${label} target in grams`} defaultValue={goal} onChange={(e) => setGoal(k, Number(e.target.value))} /></label></div>;
          })}
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        {slots.map((slot) => (
          <Card key={slot} title={slot}>
            {day.filter((m) => m.status === slot).map((m) => (
              <div key={m.id} className="task flex-wrap">
                {read(m).photo && <Photo id={read(m).photo} name={m.title} />}
                <span className="min-w-0 flex-1"><b>{m.title}</b><span className="muted block text-sm">{[read(m).time, read(m).portion, m.amount != null && `${m.amount} kcal`].filter(Boolean).join(", ")}</span></span>
                <button className="label underline" aria-pressed={!!read(m).fav} onClick={() => favourite(m)}>{read(m).fav ? "★ Favourite" : "☆ Favourite"}</button>
                <button className="label underline" onClick={() => setEditing(m)}>Edit</button>
                {(["Copy", "Move"] as const).map((action) => (
                  <select key={action} className="field text-sm" value="" aria-label={`${action} ${m.title} to another day`} onChange={(e) => { const to = e.target.value; if (action === "Copy") copy(m, to); else { setEditing(null); run(() => api(`/life/records/${m.id}`, "PATCH", { date: to })); } }}>
                    <option value="" disabled>{action} to…</option>
                    {week.filter((d) => action === "Copy" || d !== date).map((d) => <option key={d} value={d}>{longDate(d, { weekday: "short", day: "numeric", month: "short" })}</option>)}
                  </select>
                ))}
                <button className="label underline" onClick={() => confirm(`Remove ${m.title}?`) && run(async () => { await api(`/life/records/${m.id}`, "DELETE"); await release(read(m).photo, m.id); })}>Remove</button>
              </div>
            ))}
            {!day.some((m) => m.status === slot) && <p className="muted">Nothing added yet.</p>}
          </Card>
        ))}
      </div>
      <Card title={editing ? "Edit meal" : "Add a meal"}>
        <form key={editing?.id ?? "new"} onSubmit={save} className="grid gap-2 sm:grid-cols-4">
          <input className="field sm:col-span-2" name="title" required maxLength={200} placeholder="Meal name" aria-label="Meal name" defaultValue={editing?.title} />
          <select className="field" name="status" aria-label="Meal" defaultValue={editing?.status}>{slots.map((s) => <option key={s}>{s}</option>)}</select>
          <input className="field" type="time" name="time" aria-label="Time" defaultValue={old.time} />
          <input className="field" name="portion" placeholder="Portion" aria-label="Portion" defaultValue={old.portion} />
          <input className="field" type="number" min={0} max={20000} name="amount" placeholder="kcal" aria-label="Calories" defaultValue={editing?.amount ?? ""} />
          {macros.map(([k, label]) => <input key={k} className="field" type="number" min={0} step="any" name={k} placeholder={`${label} (g)`} aria-label={`${label} in grams`} defaultValue={old[k]} />)}
          <textarea className="field sm:col-span-4" name="ingredients" rows={3} maxLength={5000} aria-label="Ingredients" placeholder={"Ingredients, one per line\n200 g rice"} defaultValue={old.ingredients} />
          <label className="text-sm sm:col-span-4">Photo <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="field w-full" /></label>
          <button className="btn">{editing ? "Save changes" : "Add meal"}</button>
          {editing && <button type="button" className="btn soft" onClick={() => setEditing(null)}>Cancel</button>}
        </form>
      </Card>
      <Card title="Favourites">
        {favourites.map((m) => (
          <div key={m.id} className="task flex-wrap items-center">
            <span className="min-w-0 flex-1"><b>{m.title}</b><span className="muted block text-sm">{m.status}</span></span>
            <button className="btn soft" onClick={() => copy(m, date)}>Add to {longDate(date, { day: "numeric", month: "short" })}</button>
            <button className="label underline" onClick={() => favourite(m)}>Unfavourite</button>
          </div>
        ))}
        {!favourites.length && <p className="muted">Mark a meal as a favourite to add it again quickly.</p>}
      </Card>
      <History meals={meals} week={week} onPick={(d) => { setDate(d); setEditing(null); }} />
      <Shopping key={week[0]} week={week[0]} ingredients={shopping(meals.filter((m) => week.includes(m.date)))} />
    </>
  );
}
