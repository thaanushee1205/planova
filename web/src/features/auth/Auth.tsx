import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { auth } from "../../api";
import Logo from "../../ui/Logo";

export default function Auth({ isNew, onDone }: { isNew?: boolean; onDone: (name: string) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const { state } = useLocation();
  const [notice] = useState(() => sessionStorage.getItem("notice"));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const found: Record<string, string> = {};
    if (isNew && !body.name.trim()) found.name = "Tell us what to call you.";
    if (!/^\S+@\S+\.\S+$/.test(body.email)) found.email = "Enter an email like name@example.com.";
    if (body.password.length < 8) found.password = "Use at least 8 characters.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { const name = await auth(isNew ? "register" : "login", body); sessionStorage.removeItem("notice"); onDone(name); }
    catch (err) {
      setErrors({ form: err instanceof TypeError ? "Can't reach the server. Check your connection." : (err as Error).message });
      setBusy(false);
    }
  }
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="flex flex-col gap-1">
      <label className="label" htmlFor={name}>{label}</label>
      <div className="flex gap-1">
        <input id={name} name={name} className="field flex-1" aria-invalid={!!errors[name]} aria-describedby={errors[name] ? name + "-error" : undefined} {...props} />
        {name === "password" && <button type="button" className="icon self-center" onClick={() => setShow(!show)} aria-pressed={show} aria-label="Show password">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
      </div>
      {errors[name] && <p id={name + "-error"} className="text-sm text-[#b0404d]">{errors[name]}</p>}
    </div>
  );
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <div className="scene !rounded-none min-h-52 !items-end lg:!p-12" style={{ backgroundImage: "url(/scenes/lotus.webp)" }}>
        <div>
          <p className="text-3xl lg:text-5xl" style={{ fontFamily: "Fraunces Variable" }}>Grow through every little plan.</p>
          <p className="mt-2 hidden max-w-md sm:block">A calm garden for your tasks, habits, goals and everything in between.</p>
        </div>
      </div>
      <main className="flex items-center justify-center p-6">
        <form onSubmit={submit} noValidate className="page flex w-full max-w-sm flex-col gap-4">
          <div className="flex items-center gap-2"><Logo size={44} /><span className="text-2xl tracking-[0.16em]" style={{ fontFamily: "Fraunces Variable" }}>PLANOVA</span></div>
          <div>
            <h1 className="text-3xl">{isNew ? "Plant your first plan" : "Welcome back"}</h1>
            <p className="muted">{isNew ? "Create your account to begin." : "Sign in to your garden."}</p>
          </div>
          {notice && <p role="status" className="chip self-start">{notice}</p>}
          {isNew && field("name", "Your name", { autoComplete: "name", maxLength: 60 })}
          {field("email", "Email", { type: "email", autoComplete: "email" })}
          {field("password", "Password", { type: show ? "text" : "password", autoComplete: isNew ? "new-password" : "current-password", maxLength: 72 })}
          {errors.form && <p role="alert" className="chip late self-start">{errors.form}</p>}
          <button className="btn" disabled={busy}>{busy ? "One moment…" : isNew ? "Create account" : "Sign in"}</button>
          <p className="muted text-center">{isNew ? "Already have an account? " : "New to Planova? "}<Link className="font-bold underline" to={isNew ? "/login" : "/signup"} state={state}>{isNew ? "Sign in" : "Create an account"}</Link></p>
        </form>
      </main>
    </div>
  );
}
