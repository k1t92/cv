"use client";
import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `
precision highp float;
uniform vec2 r; uniform float t, seam, up, hot; uniform vec2 m;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
float beam(vec2 q, float x, float a, float w){ float d = q.x - x - tan(a)*q.y; float k = w*(.3 + q.y*1.2); return exp(-d*d/(k*k)) * exp(-q.y*.9); }
void main(){
  vec2 uv = gl_FragCoord.xy / r, a = vec2(r.x / r.y, 1.);
  vec2 q = vec2(uv.x, 1. - uv.y) * a;
  float s = mix(uv.x, 1. - uv.y, up) - seam;           // < 0 hell, > 0 heaven
  float px = 1. / mix(r.x, r.y, up);
  vec2 drift = vec2(t*.018, -t*.03);
  float smoke = pow(fbm(q*2.2 + drift + fbm(q*2.7 - drift*1.6)*1.3), 1.6)*2.3;
  float heat = 1. + max(-hot, 0.)*.95 - max(hot, 0.)*.45;
  float W = mix(a.x*.5, a.x, up);
  float sway = sin(t*.23)*.1;
  vec3 c = vec3(.022,.017,.02) + smoke*vec3(.045,.008,.012);
  c += vec3(1.,.09,.045) * beam(q, W*.16, .34+sway, .10) * (.18+smoke) * heat;
  c += vec3(.62,.012,.05) * beam(q, W*.86, -.42-sway*.8, .15) * (.15+smoke) * heat * .9;
  c += vec3(1.,.76,.66) * beam(q, W*.6, -.12+sway*1.4, .045) * (.1+smoke) * heat * .5;
  c += vec3(1.,.3,.2) * exp(-length((q - m*a)*vec2(1.,1.))*3.6) * smoke * .28;
  c += vec3(.96,.93,.9) * exp(s*17.) * (.03+smoke) * .34;   // light leaking in from the other side
  vec3 hell = 1. - exp(-c*1.45);
  float fold = fbm(vec2(q.x*1.1 + q.y*.7, q.y*.5 - q.x*.35)*1.7 + fbm(q*1.1 + t*.02)*1.5 + t*.012);
  float silk = smoothstep(.2,.8,fold);
  float glow = exp(-length(q - m*a)*2.2)*.06;
  vec3 heaven = mix(vec3(.80,.812,.825), vec3(.975,.975,.968), clamp(silk*(1.+max(hot,0.)*.45) + .22 + glow, 0., 1.));
  heaven -= vec3(.20,.25,.25) * exp(-s*20.) * (.25+smoke*.35);  // and smoke drifting back
  vec3 o = mix(hell, heaven, smoothstep(-px, px, s));
  gl_FragColor = vec4(o + (h(gl_FragCoord.xy + fract(t)*61.) - .5)*.035, 1.);
}`;

/** `target.current`: -1 leaning to Hell, 1 leaning to Heaven, 0 at rest. */
export function GateCanvas({ target, root }: { target: React.RefObject<number>; root: React.RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let stop = () => {};
    const start = () => { stop = run(canvas) ?? stop; };
    // The doors must be usable first; the light behind them can wait until the browser is free.
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(start, { timeout: 1500 });
    return () => { cancel(id); stop(); };

    function run(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) { canvas.style.display = "none"; return; }
    const program = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.style.display = "none"; return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["r", "t", "seam", "up", "hot", "m"].map((k) => [k, gl.getUniformLocation(program, k)]));

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stacked = matchMedia("(max-width: 47.99rem), (orientation: portrait)");
    let frame = 0, hot = 0, slow = 0, last = 0;
    // Smoke is soft by nature: phones get fewer pixels and 30 frames a second, and stay cool.
    const phone = matchMedia("(pointer: coarse)").matches;
    let scale = phone ? 0.6 : Math.min(devicePixelRatio, 1.25);
    const mouse = { x: 0.3, y: 0.4, tx: 0.3, ty: 0.4 };
    const size = () => { canvas.width = canvas.clientWidth * scale; canvas.height = canvas.clientHeight * scale; gl.viewport(0, 0, canvas.width, canvas.height); };
    const draw = (now: number) => {
      if (phone && last && now - last < 30) { frame = requestAnimationFrame(draw); return; }
      // Weak GPU: first lower the resolution, then keep the last frame as a still picture.
      if (last && now - last > (phone ? 70 : 40)) slow++;
      if (slow === 8 && scale > 0.4) { scale = 0.4; slow++; size(); }
      last = now;
      hot += (target.current - hot) * 0.045;
      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      const up = stacked.matches;
      const seam = up ? 0.5 : 0.5 - hot * 0.07;
      root.current?.style.setProperty("--seam", `${(seam * 100).toFixed(3)}%`);
      gl.uniform2f(u.r, canvas.width, canvas.height); gl.uniform1f(u.t, still ? 8 : now / 1000 + 8);
      gl.uniform1f(u.seam, seam); gl.uniform1f(u.up, up ? 1 : 0); gl.uniform1f(u.hot, hot); gl.uniform2f(u.m, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add("on");
      if (!still && slow < 24 && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => { mouse.tx = e.clientX / innerWidth; mouse.ty = e.clientY / innerHeight; };
    const wake = () => { cancelAnimationFrame(frame); last = 0; if (!document.hidden) frame = requestAnimationFrame(draw); };
    const resize = () => { size(); wake(); };
    size(); wake();
    addEventListener("resize", resize); addEventListener("pointermove", move); document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize); removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", wake);
    };
    }
  }, [root, target]);
  return <canvas ref={ref} aria-hidden />;
}
