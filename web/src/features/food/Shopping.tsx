import type { FormEvent } from "react";
import { api } from "../../api";
import { Card } from "../../ui/bits";
import { useData } from "../../ui/data";

type Saved = { id: string; title: string; date: string; status: string; details: string };
const groups: [string, RegExp | null][] = [
  ["Fruit and vegetables", /\b(apples?|bananas?|mango(es)?|lemons?|onions?|tomato(es)?|potato(es)?|carrots?|spinach|beans|peas|greens|chill?ies|chill?i|garlic|ginger|coriander|cucumbers?)\b/],
  ["Dairy and eggs", /\b(milk|curd|yogh?urt|paneer|cheese|butter|ghee|eggs?)\b/],
  ["Meat and fish", /\b(chicken|mutton|fish|prawns?|meat)\b/],
  ["Grains and pulses", /\b(rice|wheat|atta|flour|oats|bread|dal|lentils?|chickpeas|ragi|millets?|pasta|rava)\b/],
  ["Other", null],
];
const groupOf = (text: string) => groups.find(([, match]) => !match || match.test(text.toLowerCase()))![0];

// ingredients: lines worked out from this week's meals; week: the first day of that week
export default function Shopping({ ingredients, week }: { ingredients: string[]; week: string }) {
  const { data, run, status } = useData<Saved[]>("/life/records/grocery");
  const saved = (data ?? []).filter((r) => r.date === week);
  const own = saved.filter((r) => r.details);
  const rows = [
    ...ingredients.map((text) => { const title = text.slice(0, 200); return { title, group: groupOf(title), record: saved.find((r) => !r.details && r.title === title), manual: false }; }),
    ...own.map((r) => ({ title: r.title, group: r.details, record: r, manual: true })),
  ];
  const add = (title: string, details: string, state: string) => api("/life/records", "POST", { kind: "grocery", title, date: week, details, status: state });

  async function addOwn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { title, group } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (title.trim() && (await run(() => add(title, group || groupOf(title), "")))) form.reset();
  }

  return (
    <Card title="Shopping list for this week">
      {status}
      {data && groups.map(([group]) => {
        const items = rows.filter((r) => r.group === group);
        return items.length ? (
          <div key={group}>
            <h3 className="text-lg">{group}</h3>
            {items.map((item) => (
              <div key={item.record?.id ?? item.title} className="task items-center">
                <label className="flex flex-1 items-center gap-3">
                  <input type="checkbox" className="check" checked={item.record?.status === "done"} onChange={(e) => { const state = e.target.checked ? "done" : ""; run(() => item.record ? api(`/life/records/${item.record.id}`, "PATCH", { status: state }) : add(item.title, "", state)); }} />
                  {item.title}
                </label>
                {item.manual && <button className="label underline" onClick={() => run(() => api(`/life/records/${item.record!.id}`, "DELETE"))}>Remove</button>}
              </div>
            ))}
          </div>
        ) : null;
      })}
      {data && !rows.length && <p className="muted">Add ingredients to a meal, or add an item below.</p>}
      <form onSubmit={addOwn} className="flex flex-wrap gap-2">
        <input className="field flex-1" name="title" required maxLength={200} placeholder="Add an item" aria-label="Shopping item" />
        <select className="field" name="group" aria-label="Category"><option value="">Choose category for me</option>{groups.map(([g]) => <option key={g}>{g}</option>)}</select>
        <button className="btn">Add item</button>
      </form>
    </Card>
  );
}
