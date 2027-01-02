import type { ReactNode } from "react";

export function Scene({ image, title, children, position = "center", level = 1 }: { image: string; title: string; children?: ReactNode; position?: string; level?: 1 | 2 }) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <header className="scene" style={{ backgroundImage: `url(/scenes/${image}.webp)`, backgroundPosition: position }}>
      <div className="max-w-xl">
        <H className="text-3xl sm:text-4xl">{title}</H>
        {children}
      </div>
    </header>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card flex flex-col gap-3 ${className}`}>
      {title && <header className="flex items-center gap-2"><h2 className="flex-1 text-xl">{title}</h2>{action}</header>}
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="muted flex flex-col items-center gap-2 py-6 text-center">
    <Flower total={5} filled={0} size={40} />
    <p>{children}</p>
  </div>
);

export const Bar = ({ value, max, label }: { value: number; max: number; label: string }) => (
  <div className="bar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
    <i style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

export function Ring({ done, total, size = 96 }: { done: number; total: number; size?: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${done} of ${total} done`}>
      <circle cx="50" cy="50" r="42" fill="none" stroke="var(--sage)" strokeWidth="9" opacity="0.45" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} transform="rotate(-90 50 50)" opacity={pct ? 1 : 0} />
      <text x="50" y="57" textAnchor="middle" fontSize="21" fill="var(--ink)" fontFamily="Quicksand" fontWeight="700">{pct}%</text>
    </svg>
  );
}

// one petal opens for every completion
export function Flower({ total, filled, size = 64 }: { total: number; filled: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" className="flex-none">
      {Array.from({ length: total }, (_, i) => (
        <ellipse key={i} cx="0" cy="-27" rx={total > 5 ? 11 : 15} ry="21" transform={`rotate(${(360 / total) * i})`}
          fill={i < filled ? "var(--lavender)" : "transparent"} stroke={i < filled ? "#8f77bd" : "var(--muted)"} strokeWidth="1.5" opacity={i < filled ? 1 : 0.45} />
      ))}
      <circle r="11" fill={filled >= total && total ? "#e8b84b" : "var(--sage)"} />
    </svg>
  );
}
