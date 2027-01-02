import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const coats = [["#f4f1ea", "#e8622c"], ["#e9a23b", "#f7d58a"], ["#f4f1ea", "#1f1a24"], ["#e8622c", "#f4f1ea"]];

// a few extra koi that wander, dive out of sight and shy away from the cursor
export default function Koi() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext("2d")!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fish = Array.from({ length: innerWidth < 768 ? 3 : 6 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, a: Math.random() * 6.28, turn: 0, speed: 0.6 + Math.random() * 0.7, size: 16 + Math.random() * 12, seed: i * 2.3, coat: coats[i % 4] }));
    let mx = -999, my = -999, frame = 0;
    const move = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; };
    const blob = (x: number, y: number, w: number, h: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 6.29); c.fill(); };
    function draw(t: number) {
      if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of fish) {
        const dx = f.x - mx, dy = f.y - my, near = Math.hypot(dx, dy) < 160;
        f.turn += (Math.random() - 0.5) * 0.004; f.turn *= 0.97; f.a += f.turn;
        if (near) f.a += Math.sin(Math.atan2(dy, dx) - f.a) * 0.08; // turn away smoothly
        const v = f.speed * (near ? 2.6 : 1), m = f.size * 3;
        f.x = (f.x + Math.cos(f.a) * v + canvas.width + 3 * m) % (canvas.width + 2 * m) - m;
        f.y = (f.y + Math.sin(f.a) * v + canvas.height + 3 * m) % (canvas.height + 2 * m) - m;
        const s = f.size, wag = Math.sin(t / 180 * f.speed + f.seed);
        c.save(); c.translate(f.x, f.y); c.rotate(f.a);
        c.globalAlpha = Math.max(0, Math.min(0.75, 0.5 + Math.sin(t / 7000 + f.seed)));
        c.fillStyle = f.coat[0]; c.beginPath(); c.moveTo(-s * 1.2, 0);
        c.quadraticCurveTo(-s * 2, wag * s * 0.4, -s * 2.5, wag * s - s * 0.6); c.quadraticCurveTo(-s * 2, wag * s * 0.6, -s * 2.5, wag * s + s * 0.6); c.fill();
        blob(-s * 0.9, 0, s * 0.6, s * 0.28, f.coat[0]);
        blob(0.2 * s, s * 0.5, s * 0.4, s * 0.16, f.coat[0]); blob(0.2 * s, -s * 0.5, s * 0.4, s * 0.16, f.coat[0]);
        blob(0, 0, s * 1.3, s * 0.45, f.coat[0]);
        blob(s * 0.45, -s * 0.06, s * 0.45, s * 0.3, f.coat[1]); blob(-s * 0.5, s * 0.08, s * 0.35, s * 0.24, f.coat[1]);
        c.restore();
      }
      frame = requestAnimationFrame(draw); // browsers pause this in hidden tabs
    }
    frame = requestAnimationFrame(draw);
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener("pointermove", move); };
  }, []);
  return createPortal(<canvas ref={ref} className="koi" aria-hidden="true" />, document.body);
}
