import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { api } from "../api";
import { useConfirm } from "./Modal";

// loads one resource; every change is saved first, then reloaded
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [note, setNote] = useState("");
  async function run(work?: () => Promise<unknown>) {
    try { await work?.(); setData(await api(path)); setNote(""); return true; }
    catch (e) { setNote(e instanceof TypeError ? "You're offline, so this couldn't be saved or loaded." : (e as Error).message); return false; }
  }
  useEffect(() => { setData(null); run(); }, [path]);
  return { data, run, status: note ? <p role="alert" className="chip late">{note}</p> : data === null ? <p className="muted">Loading…</p> : null };
}

export async function submit(e: FormEvent<HTMLFormElement>, save: (f: Record<string, string>) => Promise<boolean>) {
  e.preventDefault();
  const form = e.currentTarget;
  if (await save(Object.fromEntries(new FormData(form)) as Record<string, string>)) form.reset();
}

export function Delete({ onYes, what = "this" }: { onYes: () => void; what?: string }) {
  const confirm = useConfirm();
  return <button type="button" className="icon" aria-label={`Delete ${what}`} onClick={async () => (await confirm(`Delete ${what} for good?`)) && onYes()}><Trash2 size={17} /></button>;
}
