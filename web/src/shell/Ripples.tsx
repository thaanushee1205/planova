import { useEffect, useRef } from "react";

const MAX = 12, LIFE = 2.2;
const vertex = "attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x+1.0, 1.0-p.y)*0.5; gl_Position = vec4(p,0.0,1.0); }";
const fragment = `precision mediump float;
varying vec2 uv; uniform sampler2D pond; uniform vec2 size, cover; uniform vec3 drops[${MAX}]; uniform vec2 at, flow;
void main(){
  vec2 shift = vec2(0.0); float light = 0.0, strength = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    float age = drops[i].z; if (age < 0.0) continue;
    vec2 d = uv*size - drops[i].xy; float r = length(d);
    float edge = r - age*160.0;
    float fade = exp(-edge*edge/900.0) * max(0.0, 1.0 - age/${LIFE.toFixed(1)});
    float wave = sin(edge*0.16) * fade;
    shift += normalize(d + 0.001) * wave * 9.0; light += wave*0.07; strength += fade;
  }
  // current: water near the pointer is pulled the way the pointer is travelling
  vec2 g = uv*size - at; float near = exp(-dot(g,g)/22000.0);
  shift -= flow * near; strength += length(flow) * near * 0.08;
  vec4 c = texture2D(pond, (uv + shift/size - 0.5) * cover + 0.5);
  float a = clamp(strength*2.5, 0.0, 1.0);
  gl_FragColor = vec4((c.rgb + light) * a, a);
}`;

// one shared canvas that redraws the pond video with ripples, and only while there are ripples
export default function Ripples() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl");
    if (!gl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const drops: { x: number; y: number; born: number }[] = [];
    let frame = 0, last = 0;
    const cur = { x: 0, y: 0, vx: 0, vy: 0, px: NaN, py: NaN };

    function draw(now: number) {
      while (drops.length && (now - drops[0].born) / 1000 > LIFE) drops.shift();
      const video = [...document.querySelectorAll<HTMLElement>(".pond-layer")].find((l) => l.style.opacity === "1")?.querySelector("video");
      if (!drops.length || !video || video.readyState < 2) { gl!.clear(gl!.COLOR_BUFFER_BIT); frame = 0; return; }
      const { clientWidth: w, clientHeight: h } = canvas;
      // half resolution is enough for water, and cheap on phones
      if (canvas.width !== w >> 1 || canvas.height !== h >> 1) { canvas.width = w >> 1; canvas.height = h >> 1; gl!.viewport(0, 0, canvas.width, canvas.height); }
      const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
      gl!.uniform2f(at("size"), w, h);
      gl!.uniform2f(at("cover"), w / (video.videoWidth * scale), h / (video.videoHeight * scale));
      const data = new Float32Array(MAX * 3).fill(-1);
      drops.forEach((d, i) => data.set([d.x, d.y, (now - d.born) / 1000], i * 3));
      gl!.uniform3fv(at("drops"), data);
      gl!.uniform2f(at("at"), cur.x, cur.y);
      gl!.uniform2f(at("flow"), cur.vx, cur.vy);
      cur.vx *= 0.95; cur.vy *= 0.95; // water settles
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, video);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    }
    function drop(e: PointerEvent) {
      const now = performance.now();
      if (!Number.isNaN(cur.px)) {
        const clamp = (n: number) => Math.max(-30, Math.min(30, n));
        cur.vx = clamp(cur.vx * 0.7 + (e.clientX - cur.px) * 0.3);
        cur.vy = clamp(cur.vy * 0.7 + (e.clientY - cur.py) * 0.3);
      }
      cur.x = cur.px = e.clientX; cur.y = cur.py = e.clientY;
      if (e.type === "pointerdown") cur.vx = cur.vy = 0;
      if (e.type === "pointermove" && now - last < 110) return;
      last = now;
      if (drops.push({ x: e.clientX, y: e.clientY, born: now }) > MAX) drops.shift();
      if (!frame) frame = requestAnimationFrame(draw);
    }
    window.addEventListener("pointermove", drop, { passive: true });
    window.addEventListener("pointerdown", drop, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", drop); window.removeEventListener("pointerdown", drop); };
  }, []);
  return <canvas ref={ref} className="ripples" />;
}
