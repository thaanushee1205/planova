import { useState, type FormEvent, type ReactNode } from "react";
import { Download, LogOut } from "lucide-react";
import { api, file, type Prefs } from "../../api";
import { formatDate } from "../../format";
import { usePlanner } from "../../planner";
import { Card, Scene } from "../../ui/bits";

const Label = ({ text, children }: { text: string; children: ReactNode }) => <label className="flex flex-col gap-1"><span className="label">{text}</span>{children}</label>;

// each section saves on its own and reports beside its button
function Section({ title, button, save, children }: { title: string; button: string; save: (f: Record<string, string>, form: HTMLFormElement) => Promise<string>; children: ReactNode }) {
  const [note, setNote] = useState({ text: "", bad: false });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    try { setNote({ text: await save(Object.fromEntries(new FormData(form)) as Record<string, string>, form), bad: false }); }
    catch (err) { setNote({ text: err instanceof TypeError ? "You're offline." : (err as Error).message, bad: true }); }
  }
  return (
    <Card title={title}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {children}
        <div className="flex flex-wrap items-center gap-3"><button className="btn">{button}</button><span role="status" className={note.bad ? "chip late" : "muted"}>{note.text}</span></div>
      </form>
    </Card>
  );
}

export default function Settings({ onOut }: { onOut: () => void }) {
  const { prefs, setPrefs, today } = usePlanner();
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const [problem, setProblem] = useState("");
  const patch = async (body: Partial<Prefs>) => { setPrefs(await api("/me", "PATCH", body)); return "Saved"; };
  async function download() {
    try {
      const url = URL.createObjectURL(await (await file("/me/export")).blob());
      Object.assign(document.createElement("a"), { href: url, download: `planova-export-${today}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setProblem("");
    } catch { setProblem("The export didn't download. Try again."); }
  }
  const key = JSON.stringify(prefs);
  return (
    <>
      <Scene image="lilies" title="Settings" position="center 30%"><p>Make the garden your own.</p></Scene>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="Profile" button="Save profile" save={(f) => patch({ name: f.name })}>
          <Label key={key} text="Name"><input className="field" name="name" defaultValue={prefs.name} required maxLength={60} /></Label>
          <p className="muted text-sm">Signed in as {prefs.email}</p>
        </Section>
        <Section title="Appearance and formats" button="Save preferences" save={(f) => patch({ theme: f.theme as Prefs["theme"], dateFormat: f.dateFormat as Prefs["dateFormat"], clock: f.clock as Prefs["clock"], weekStart: Number(f.weekStart) as 0 | 1 })}>
          <div key={key} className="contents">
          <Label text="Theme"><select className="field" name="theme" defaultValue={prefs.theme}><option value="system">Match device</option><option value="light">Light: meadow</option><option value="dark">Dark: evening pond</option></select></Label>
          <Label text="Date format"><select className="field" name="dateFormat" defaultValue={prefs.dateFormat}>{(["medium", "dmy", "mdy", "iso"] as const).map((f) => <option key={f} value={f}>{formatDate(today, f)}</option>)}</select></Label>
          <Label text="Time format"><select className="field" name="clock" defaultValue={prefs.clock}><option value="12">12-hour</option><option value="24">24-hour</option></select></Label>
          <Label text="Week starts on"><select className="field" name="weekStart" defaultValue={prefs.weekStart}><option value="0">Sunday</option><option value="1">Monday</option></select></Label>
          </div>
        </Section>
        <Section title="Password" button="Change password" save={async (f) => {
          if (f.next !== f.again) throw new Error("The new passwords don't match.");
          await api("/me/password", "POST", { current: f.current, next: f.next });
          sessionStorage.setItem("notice", "Password changed. Sign in again.");
          onOut();
          return "";
        }}>
          <Label text="Current password"><input className="field" type="password" name="current" autoComplete="current-password" required /></Label>
          <Label text="New password (8+ characters)"><input className="field" type="password" name="next" autoComplete="new-password" minLength={8} maxLength={72} required /></Label>
          <Label text="Repeat new password"><input className="field" type="password" name="again" autoComplete="new-password" minLength={8} maxLength={72} required /></Label>
          <p className="muted text-sm">Changing it signs you out on every device.</p>
        </Section>
        <div className="flex flex-col gap-4">
          <Card title="Notifications">
            <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={prefs.reminders} onChange={(e) => patch({ reminders: e.target.checked }).catch(() => setProblem("That setting didn't save."))} />Show reminders and alerts</label>
            <p className="muted text-sm">Alerts arrive only while Planova is open.</p>
            {permission === "default" && <button className="btn soft self-start" onClick={() => Notification.requestPermission().then(setPermission)}>Allow browser notifications</button>}
            {permission !== "default" && <p className="muted text-sm">{permission === "granted" ? "Browser notifications are allowed." : permission === "denied" ? "Notifications are blocked in your browser settings." : "This browser has no notifications."}</p>}
          </Card>
          <Card title="Your data">
            <p className="muted text-sm">Download your planner as JSON. Uploaded documents are listed by name; download those files from Life Planner.</p>
            <button className="btn soft self-start" onClick={download}><Download size={18} />Export data</button>
          </Card>
          <Card title="Account"><button className="btn soft self-start" onClick={onOut}><LogOut size={18} />Log out</button></Card>
          {problem && <p role="alert" className="chip late">{problem}</p>}
        </div>
      </div>
    </>
  );
}
