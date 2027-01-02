import { useEffect, useRef, useState } from "react";
import Ripples from "./Ripples";

const readTheme = (): "day" | "night" => (document.documentElement.dataset.theme === "dark" ? "night" : "day");

export default function VideoBackground() {
  const [mode, setMode] = useState(readTheme);
  const [shown, setShown] = useState(mode);
  const videos = { day: useRef<HTMLVideoElement>(null), night: useRef<HTMLVideoElement>(null) };
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const watch = new MutationObserver(() => setMode(readTheme()));
    watch.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    setMode(readTheme());
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (still) { setShown(mode); return; }
    const next = videos[mode].current!;
    const old = videos[mode === "day" ? "night" : "day"].current!;
    let pause = 0;
    // fade only once the incoming video has a frame, so there is never a blank
    const ready = () => {
      if (old.currentTime && next.duration) next.currentTime = old.currentTime % next.duration;
      next.play().catch(() => {});
      setShown(mode);
      pause = window.setTimeout(() => old.pause(), 2700);
    };
    if (!next.getAttribute("src")) { next.src = `/videos/pond-${mode}.mp4`; next.load(); }
    if (next.readyState >= 2) ready(); else next.addEventListener("loadeddata", ready, { once: true });
    const visibility = () => { if (document.hidden) next.pause(); else next.play().catch(() => {}); };
    document.addEventListener("visibilitychange", visibility);
    return () => { clearTimeout(pause); next.removeEventListener("loadeddata", ready); document.removeEventListener("visibilitychange", visibility); };
  }, [mode, still]);

  return (
    <div className="pond" aria-hidden="true">
      {(["day", "night"] as const).map((m) => (
        <div key={m} className="pond-layer" data-pond={m} style={{ opacity: shown === m ? 1 : 0, backgroundImage: `url(/videos/pond-${m}.jpg)` }}>
          {!still && <video ref={videos[m]} muted loop playsInline autoPlay preload="auto" poster={`/videos/pond-${m}.jpg`} disablePictureInPicture />}
        </div>
      ))}
      <Ripples />
    </div>
  );
}
