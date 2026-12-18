import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const seg = (a, t0, t1) => clamp((a - t0) / (t1 - t0));
const eo = t => 1 - Math.pow(1 - t, 3), ei = t => t * t * t;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth <= 900;
const body = document.body;
const SVGNS = 'http://www.w3.org/2000/svg';

/* ================= rolagem: Lenis + ScrollTrigger ================= */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (window.Lenis && !reduceMotion){
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function scrollToEl(el){
  if (lenis) lenis.scrollTo(el, { duration: 2.4, easing: t => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
}

/* ================= seções, geometria em cache, progresso ================= */
const SEC = Object.fromEntries($$('[data-mode]').map(el => [el.dataset.mode, el]));
const ORDER = Object.keys(SEC);
const darkEls = $$('[data-theme="dark"]');
const GEO = new Map();
// timeline cards of the teardown section: geometry cached here, never read per frame
const TL = $$('.tl-item').map(el => ({ el, part: el.dataset.part || null, step: el.dataset.step, top: 0, left: 0, w: 0, h: 0, right: false, op: '' }));
let docH = document.documentElement.scrollHeight;
function measure(){
  for (const el of [...Object.values(SEC), ...darkEls]){
    const r = el.getBoundingClientRect(); GEO.set(el, { top: r.top + scrollY, h: r.height });
  }
  for (const it of TL){
    const r = it.el.getBoundingClientRect();
    Object.assign(it, { top: r.top + scrollY, left: r.left, w: r.width, h: r.height, right: r.left + r.width / 2 > innerWidth / 2 });
  }
  for (const st of $$('.layer .ato-stage, .hero-stage')){
    const layer = st.closest('.layer') || st.closest('.sec');
    const a = layer.getBoundingClientRect(), b = st.getBoundingClientRect();
    GEO.set(st, { dx: b.left - a.left, dy: b.top - a.top, w: b.width, h: b.height });
  }
  docH = document.documentElement.scrollHeight;
}
const rectOf = el => { const g = GEO.get(el); const top = g.top - scrollY; return { top, height: g.h, bottom: top + g.h }; };
function progressOf(el){
  const r = rectOf(el), span = r.height - innerHeight;
  return span > 1 ? clamp(-r.top / span) : clamp(-r.top / innerHeight);
}
// Transition timing, in screen heights: a transition starts `lead` before the outgoing section ends and the
// veil reaches full cover `cover` after that end. t runs 0→1 over TR_SPAN screens; the screen is fully covered
// for T_C1 < t < T_C2, and the section swap happens at t = 0.5.
const TR = { lead: 0.45, cover: 0.3 };
const TR_SPAN = 2 * TR.lead + 1, T_C1 = (TR.lead + TR.cover) / TR_SPAN, T_C2 = 1 - T_C1;
// progresso do ato: começa quando a transição de entrada acaba e termina antes de a de saída começar,
// para a coreografia do ato nunca brigar com as transições
function actP(el){
  const g = GEO.get(el), span = g.h - innerHeight;
  if (span <= 1) return progressOf(el);
  const start = el === SEC.hero ? 0 : clamp(TR.lead * innerHeight / span, 0, 0.3);      // a transição de entrada termina aqui
  const end = el === SEC.final ? 1 : clamp(1 - TR.lead * innerHeight / span, 0.5, 1);    // a de saída começa aqui
  return clamp((progressOf(el) - start) / (end - start));
}
function stageRect(st){
  const g = GEO.get(st), sec = st.closest('[data-mode]'), sr = rectOf(sec);
  const pinned = !!st.closest('.layer');
  const layerTop = pinned ? Math.min(Math.max(sr.top, 0), sr.bottom - innerHeight) : sr.top;
  return { left: g.dx, top: layerTop + g.dy, width: g.w, height: g.h };
}
function currentMode(){
  const y = innerHeight * 0.5;
  for (const [k, el] of Object.entries(SEC)){ const r = rectOf(el); if (r.top <= y && r.bottom > y) return k; }
  return ORDER.at(-1);
}
const themeAt = y => darkEls.some(el => { const r = rectOf(el); return r.top <= y && r.bottom > y; });
measure();
addEventListener('load', measure);
document.fonts?.ready.then(measure);
if (window.ResizeObserver) new ResizeObserver(() => measure()).observe(document.body);

/* ================= ponteiro global (mexer a pólvora, inclinar o hero) ================= */
const PTR = { x: -1, y: -1, vx: 0, vy: 0, nx: 0.5, ny: 0.5, moved: false };
addEventListener('pointermove', e => {
  if (PTR.x >= 0){ PTR.vx = e.clientX - PTR.x; PTR.vy = e.clientY - PTR.y; }
  PTR.x = e.clientX; PTR.y = e.clientY; PTR.nx = e.clientX / innerWidth; PTR.ny = e.clientY / innerHeight; PTR.moved = true;
}, { passive: true });

/* ================= ano corrente: a linha do tempo no header ================= */
const yearEl = $('#year'), yearB = $('#year b');
const YEARS = $$('[data-year]').map(el => ({ el, y: +el.dataset.year, approx: 'approx' in el.dataset }));
let lastYear = '';
function updateYear(){
  const sy = scrollY; let out = null, prev = null;
  for (const k of YEARS){
    const g = GEO.get(k.el), a = g.top - innerHeight * 0.5, b = g.top + g.h - innerHeight;
    if (sy < a){
      if (prev){ const pg = GEO.get(prev.el), pe = pg.top + pg.h - innerHeight, t = smooth(pe, a, sy);
        out = { y: Math.round(lerp(prev.y, k.y, t)), approx: t < 0.5 ? prev.approx : k.approx }; }
      break;
    }
    out = k; prev = k;
    if (sy <= b) break;
  }
  const s = out ? `${out.y}|${out.approx}` : '';
  if (s === lastYear) return; lastYear = s;
  if (out){ yearB.textContent = out.y; yearEl.classList.toggle('exact', !out.approx); }
}

/* ================= tempos de texto (3 por ato) ================= */
const BEATS = new Map(Object.values(SEC).map(sec => [sec, { beats: $$('.beat', sec), ticks: $$('.ticks i', sec), last: '' }]));
function updateBeats(sec, p){
  const B = BEATS.get(sec); if (!B || !B.beats.length) return;
  const o = [1 - smooth(0.27, 0.33, p), smooth(0.34, 0.40, p) - smooth(0.63, 0.69, p), smooth(0.70, 0.76, p)];
  const cols = sec.dataset.beats === 'cols' && !isMobile(); // panorama: os três tempos ficam visíveis, o atual acende
  const key = cols + o.map(v => v.toFixed(2)).join();
  if (key === B.last) return; B.last = key;
  B.beats.forEach((el, i) => { el.style.opacity = (cols ? 0.28 + 0.72 * o[i] : o[i]).toFixed(2); el.style.transform = cols ? '' : `translateY(${((1 - o[i]) * 10).toFixed(1)}px)`; });
  const cur = o.indexOf(Math.max(...o));
  B.ticks.forEach((t, i) => t.classList.toggle('on', i === cur));
}
const heroCopy = $('.hero-copy'), heroKick = $('.hero-kicker'), heroCue = $('.scroll-cue');
let heroKey = '';
function updateHeroCopy(){
  const p = progressOf(SEC.hero), o = 1 - smooth(0.2, 0.38, p), cue = 1 - smooth(0, 0.06, p);
  const key = o.toFixed(2) + cue.toFixed(2); if (key === heroKey) return; heroKey = key;
  heroCopy.style.opacity = o.toFixed(2); heroCopy.style.transform = `translateY(${((1 - o) * 40).toFixed(1)}px)`;
  heroKick.style.opacity = o.toFixed(2); heroCue.style.opacity = (cue * 0.75).toFixed(2);
}

/* ================= vertical timeline (teardown) ================= */
// tau: fractional index of the card whose center sits on the focus line; limited to [-1, n]
function tlTau(){
  const n = TL.length; if (n < 2) return 0;
  const f = scrollY + innerHeight * (isMobile() ? 0.7 : 0.5), c = i => TL[i].top + TL[i].h / 2;
  if (f < c(0)) return Math.max(-1, (f - c(0)) / (c(1) - c(0)));
  for (let i = 0; i < n - 1; i++) if (f < c(i + 1)) return i + (f - c(i)) / (c(i + 1) - c(i));
  return Math.min(n, n - 1 + (f - c(n - 1)) / (c(n - 1) - c(n - 2)));
}
// cards fade out under the header (desktop) or before they reach the model at the top (mobile); only with 3D
function updateTimeline(){
  const H = innerHeight, mob = isMobile();
  for (const it of TL){
    const top = it.top - scrollY, o = (mob ? smooth(0.47 * H, 0.53 * H, top) : smooth(0.08 * H, 0.25 * H, top)).toFixed(2);
    if (o !== it.op){ it.op = o; it.el.style.opacity = o; }
  }
}

/* ================= transitions: each section boundary has its own ================= */
// c: the outgoing section is covered (0→1); u: the incoming one is revealed (0→1); t: the whole transition (0→1)
// Every boundary uses a different mechanism (halftone, fire line, rifled bore, page, star, drum, slit), all on the same
// clock: the screen is fully covered for T_C1 < t < T_C2 (the swap happens at t = 0.5), the edge that reveals is the
// edge that covered, delayed, and something keeps moving on screen while it is covered.
const TRANS = { hero: 'reticula', polvora: 'queimada', mecha: 'cano', pederneira: 'pagina', teardown: 'shot', revolver: 'tambor', ferrolho: 'linha' };
function trState(){
  const H = innerHeight, y = scrollY, lead = TR.lead * H, half = (TR.lead + TR.cover) * H;
  for (let i = 0; i < ORDER.length - 1; i++){
    const ga = GEO.get(SEC[ORDER[i]]), gb = GEO.get(SEC[ORDER[i + 1]]);
    const s0 = ga.top + ga.h - H, bt = gb.top;
    if (y < s0 - lead) return null;
    if (y > bt + lead) continue;
    return { a: ORDER[i], b: ORDER[i + 1], k: TRANS[ORDER[i]], c: clamp((y - (s0 - lead)) / half), u: clamp((y - (bt - TR.cover * H)) / half),
             t: clamp((y - (s0 - lead)) / (TR_SPAN * H)) };
  }
  return null;
}

// design tokens read once from the stylesheet (the veils use the same palette as the page)
const TOK = (() => { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
  return { paper: v('--paper'), ink: v('--ink'), sepia: v('--sepia'), red: v('--red'), dark: v('--dark'), onDark: v('--on-dark'), redOnDark: v('--red-on-dark') }; })();
const FLAME = '#F6C27A', ASH = '#120F0D', CHAR = '#5B3A22', BRASS = '#D9B877', HALFTONE = '#2A2520';
// fixed pseudo-random numbers: every veil is a pure function of t, so it scrubs the same way in both directions
const RND = (() => { let s = 7; return [...Array(4096)].map(() => (s = (s * 16807) % 2147483647) / 2147483647); })();

/* ---------- SVG veils (rifled bore, star, page, drum, slit) ---------- */
const FX = { svg: $('#fx'), on: false, shown: new Set(), last: {}, frz: {}, dbg: null };
const E_ = Object.fromEntries(['fxWave', 'fxCopies', 'fxPage', 'fxBand', 'fxFold', 'fxTop', 'fxBot', 'fxLine'].map(k => [k, $('#' + k)]));
const COPIES = [...Array(7)].map(() => { const el = E_.fxCopies.appendChild(document.createElementNS(SVGNS, 'path'));
  el.setAttribute('vector-effect', 'non-scaling-stroke'); el.setAttribute('fill', 'none'); return el; });
const N_COPY = 6; // copies + hole share the delays j * T_C2 / N_COPY, j = 1..N_COPY (j = N_COPY is the hole)
const attrs = (el, o) => { for (const k in o) el.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]); };
// unit shapes (radius ~1) built once; per frame only scaled/rotated copies of these points are written
const N_PTS = 180;
function unitShape(rad){
  const pts = new Float32Array(N_PTS * 2); let min = Infinity, d = '';
  for (let i = 0; i < N_PTS; i++){ const a = i / N_PTS * Math.PI * 2, r = rad(a, i); pts[i * 2] = Math.cos(a) * r; pts[i * 2 + 1] = Math.sin(a) * r; min = Math.min(min, r);
    d += (i ? 'L' : 'M') + pts[i * 2].toFixed(4) + ' ' + pts[i * 2 + 1].toFixed(4); }
  return { pts, min, d: d + 'Z' };
}
const PH = [...Array(5)].map(() => Math.random() * 6.28), JIT = [...Array(N_PTS)].map(() => (Math.random() - 0.5) * 0.018);
const STAR_R = [...Array(30)].map((_, i) => i % 2 ? 0.42 + Math.random() * 0.2 : 0.8 + Math.random() * 0.35);
const SHAPES = {
  ink: unitShape((a, i) => 1 + 0.03 * Math.sin(3 * a + PH[0]) + 0.022 * Math.sin(7 * a + PH[1]) + 0.014 * Math.sin(17 * a + PH[2]) + 0.008 * Math.sin(41 * a + PH[3]) + JIT[i]),
  star: unitShape((a, i) => { const f = a / (Math.PI * 2) * 30, k = Math.floor(f), t = f - k;
    return lerp(STAR_R[k % 30], STAR_R[(k + 1) % 30], t) * (1 + 0.04 * Math.sin(23 * a + PH[4]) + JIT[i] * 1.5); }),
};
function ringD(S, cx, cy, sc, rot){
  const c = Math.cos(rot), s = Math.sin(rot), p = S.pts; let d = '';
  for (let i = 0; i < N_PTS; i++){ const x = p[i * 2], y = p[i * 2 + 1];
    d += (i ? 'L' : 'M') + (cx + (x * c - y * s) * sc).toFixed(1) + ' ' + (cy + (x * s + y * c) * sc).toFixed(1); }
  return d + 'Z';
}
// radial edge: born at R0 px, grows exponentially (constant perceived speed) and reaches 1.02 diagonals at T_C1,
// enough to cover the screen from any center; the shape is scaled by edge / min radius so its valleys cover too
const R0 = 6;
const edgeAt = (tau, D) => tau <= 0 ? 0 : D * 1.02 * Math.exp(Math.log(D * 1.02 / R0) / T_C1 * (tau - T_C1));
// linear sweeps (halftone, fire, page, drum, slit): position 0→1, full cover at T_C1
const posAt = tau => clamp(tau / T_C1);
// the two radial veils with concentric copies; from: screen point of the outgoing section · to: where the center
// slides under full cover ('center' of the screen, or 'same')
const WAVES = {
  cano: { shape: 'ink',  from: 'muzzle', to: 'center', fill: TOK.dark,  stroke: TOK.paper, sw: 2, copy: [TOK.paper, [1.4, 0.8], '0.5'], spin: 1.6 },
  shot: { shape: 'star', from: 'muzzle', to: 'center', fill: TOK.paper, stroke: TOK.red,   sw: 5, copy: [TOK.red, [1.2, 1.2], '0.75'], spin: 0.9 },
};
// clip of the screen rectangle by the half-plane f >= 0 (the page turning on the diagonal)
function clipPoly(poly, f){ const out = []; for (let i = 0; i < poly.length; i++){ const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
  if (fp >= 0) out.push(p); if ((fp >= 0) !== (fq >= 0)){ const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out; }
const ptsStr = poly => poly.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');

/* ---------- canvas veils (halftone, fire line) ---------- */
const fxc = $('#fxc'), fctx = fxc.getContext('2d');
let fxcOn = false;
function sizeFxc(){ const d = Math.min(devicePixelRatio, 2); fxc.width = innerWidth * d; fxc.height = innerHeight * d; fctx.setTransform(d, 0, 0, d, 0, 0); }
sizeFxc(); addEventListener('resize', sizeFxc);

// halftone (hero → pólvora): engraving dots swell in a ramp that runs from left to right until they merge; the same
// ramp, delayed, opens them back as holes. Light dotted columns ride the delayed fronts while the screen is covered.
function drawHalftone(t, W, H){
  const g = fctx, c = W < 600 ? 14 : 18, rMax = c * 0.74, ramp = clamp(W * 0.18, 120, 260), jit = 0.25 * ramp;
  const span = W + ramp + jit, cols = Math.ceil(W / c) + 1, rows = Math.ceil(H / c) + 1;
  const fOut = span * posAt(t), fIn = span * posAt(t - T_C2);
  const dots = f => { // a ramp of dots at front f: solid behind it, growing dots inside it, nothing ahead of it
    const solid = f - ramp - jit; if (solid > 0) g.rect(0, -1, Math.min(solid, W + 1), H + 2);
    for (let i = Math.max(0, Math.floor(solid / c)); i < cols && i * c < f; i++) for (let j = 0; j < rows; j++){
      const r = rMax * clamp((f - i * c - RND[(i * 31 + j * 17) & 4095] * jit) / ramp);
      if (r > 0.4){ g.moveTo(i * c + r, j * c); g.arc(i * c, j * c, r, 0, Math.PI * 2); }
    }
  };
  g.fillStyle = HALFTONE; g.beginPath(); dots(fOut); g.fill();
  if (fIn > 0){ g.globalCompositeOperation = 'destination-out'; g.beginPath(); dots(fIn); g.fill(); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = TOK.onDark; g.globalAlpha = 0.6;
  for (let j = 1; j < N_COPY; j++){ // delayed fronts, drawn only where the screen is solid
    const x = span * posAt(t - j * T_C2 / N_COPY) - ramp - jit * 0.5;
    if (x < Math.max(fIn, 0) + c || x > fOut - ramp - jit || x > W) continue;
    for (let y = c / 2; y < H; y += c) g.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
  }
  g.globalAlpha = 1;
  return { cx: fOut, cy: H / 2, rOut: fOut, rIn: fIn, cov: span, fmin: 1 };
}

// fire line (pólvora → mecha): a ragged burning front comes down from the top and leaves ash behind; once the page is
// consumed the ash edge follows the same path down and the new section appears behind it. Embers and a little smoke
// rise from the front and keep drifting over the ash while the screen is covered.
const FIRE = { amp: 30, glow: 60, step: 12, embers: 190, smoke: 9 };
function fireEdge(g, base, t, W, seed, back){
  const n = Math.ceil(W / FIRE.step) + 1;
  for (let s = 0; s <= n; s++){
    const i = back ? n - s : s, x = i * FIRE.step;
    const y = base + FIRE.amp * (0.45 * Math.sin(x * 0.011 + seed) + 0.3 * Math.sin(x * 0.027 + seed * 2 + t * 9) + 0.25 * (RND[(i * 7 + seed * 131) & 4095] * 2 - 1));
    g.lineTo(x, y);
  }
}
function drawFire(t, W, H){
  const g = fctx, total = H + 2 * (FIRE.amp + FIRE.glow), yAt = tau => -FIRE.amp - FIRE.glow + total * posAt(tau);
  const yOut = yAt(t), yIn = yAt(t - T_C2), started = t - T_C2 > 0;
  // the fire lights the page just ahead of it
  if (yOut < H + FIRE.glow){
    const sg = g.createLinearGradient(0, yOut - FIRE.amp, 0, yOut + 110);
    sg.addColorStop(0, 'rgba(224,101,76,0.28)'); sg.addColorStop(1, 'rgba(224,101,76,0)');
    g.fillStyle = sg; g.fillRect(0, yOut - FIRE.amp, W, 110 + FIRE.amp);
  }
  // ash: from the trailing edge (or the top) down to the burning front, still glowing just behind the front
  const ash = new Path2D();
  if (started){ ash.moveTo(0, yIn); fireEdge(ash, yIn, 0, W, 2, false); } else { ash.moveTo(-2, -2); ash.lineTo(W + 2, -2); }
  fireEdge(ash, yOut, t, W, 1, true); ash.closePath();
  g.fillStyle = ASH; g.fill(ash);
  if (yOut - 240 < H){
    const eg = g.createLinearGradient(0, yOut - 240, 0, yOut + FIRE.amp);
    eg.addColorStop(0, 'rgba(91,58,34,0)'); eg.addColorStop(0.7, 'rgba(120,40,22,0.55)'); eg.addColorStop(1, 'rgba(190,70,40,0.85)');
    g.save(); g.clip(ash); g.fillStyle = eg; g.fillRect(0, Math.max(yIn, yOut - 240), W, 240 + FIRE.amp); g.restore();
  }
  // burning front: wide red halo, orange body, thin yellow core
  if (yOut - FIRE.amp < H + FIRE.glow){
    g.beginPath(); g.moveTo(0, yOut); fireEdge(g, yOut, t, W, 1, false);
    g.lineJoin = 'round';
    g.strokeStyle = TOK.red; g.globalAlpha = 0.45; g.lineWidth = 22; g.stroke();
    g.strokeStyle = TOK.redOnDark; g.globalAlpha = 0.9; g.lineWidth = 8; g.stroke();
    g.strokeStyle = FLAME; g.globalAlpha = 1; g.lineWidth = 2.5; g.stroke();
  }
  // trailing edge: charred rim with a dying glow
  if (started){
    g.beginPath(); g.moveTo(0, yIn); fireEdge(g, yIn, 0, W, 2, false);
    g.strokeStyle = CHAR; g.globalAlpha = 0.85; g.lineWidth = 7; g.stroke();
    g.strokeStyle = TOK.redOnDark; g.globalAlpha = 0.6; g.lineWidth = 1.5; g.stroke();
  }
  // smoke puffs rising from the front, then embers (born on the front, or among the ash while it is all covered)
  for (let i = 0; i < FIRE.smoke; i++){
    const b = RND[i + 3000] * T_C1, age = t - b, life = 0.22; if (age < 0 || age > life) continue;
    const x = RND[i + 3100] * W, y = yAt(b) - age * H * 1.6, r = 50 + 90 * (age / life);
    const sm = g.createRadialGradient(x, y, 0, x, y, r); sm.addColorStop(0, 'rgba(234,224,203,0.12)'); sm.addColorStop(1, 'rgba(234,224,203,0)');
    g.globalAlpha = 1 - age / life; g.fillStyle = sm; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.fillStyle = FLAME;
  for (let i = 0; i < FIRE.embers; i++){
    const b = RND[i] * T_C2, life = 0.08 + 0.16 * RND[i + 1000], age = t - b; if (age < 0 || age > life) continue;
    const x0 = RND[i + 500] * W, y0 = b < T_C1 ? yAt(b) : yIn + 0.5 * FIRE.glow + RND[i + 2000] * Math.max(0, Math.min(yOut, H) - yIn);
    const y = y0 - (0.5 + 0.9 * RND[i + 1500]) * H * age, x = x0 + Math.sin(age * 40 + i) * 7;
    if (y < (started ? yIn : -10) || y > H + 4) continue;
    const sz = 2 + 1.6 * RND[i + 2500]; g.globalAlpha = 1 - age / life; g.fillRect(x, y, sz, sz);
  }
  g.globalAlpha = 1;
  return { cx: W / 2, cy: yOut, rOut: total * posAt(t), rIn: total * posAt(t - T_C2), cov: total, fmin: 1 };
}

function drawFx(tr, P){
  const W = innerWidth, H = innerHeight, D = Math.hypot(W, H), used = new Set();
  const show = (name, o) => { const el = E_[name]; used.add(el); if (o) attrs(el, o); if (el.style.display !== 'inline') el.style.display = 'inline'; return el; };
  let nc = 0, canvasUsed = false;
  // pooled copies are reused across veils: a copy without its own transform must not keep the previous one
  const copy = (d, o) => { const el = COPIES[nc++]; if (!el) return; if (el._d !== d){ el.setAttribute('d', d); el._d = d; } attrs(el, { transform: '', ...o }); if (el.style.display !== 'inline') el.style.display = 'inline'; };
  const at = key => { const p = P?.[key]; if (p) FX.last[key] = p; return p || FX.last[key] || [W / 2, H / 2]; };
  FX.dbg = null;
  if (tr && tr.t > 0 && tr.t < 1){
    const { k, t } = tr, taus = [...Array(N_COPY - 1)].map((_, j) => t - (j + 1) * T_C2 / N_COPY), w = WAVES[k];
    // center: follows the outgoing point while that section is drawn (t < 0.5) and, under full cover, slides to `to`
    // by the swap. With no history it is the same scrolling down or up: no stale point from an earlier pass.
    const center = (from, to) => {
      const live = t < 0.5 ? at(from) : null;
      if (live) FX.frz[k] = live;
      const b = to === 'center' || !FX.frz[k] ? [W / 2, H / 2] : FX.frz[k];
      if (t < T_C1) return live;
      if (!live) return b;
      const m = smooth(T_C1, 0.5, t); return [lerp(live[0], b[0], m), lerp(live[1], b[1], m)];
    };
    if (w){
      const S = SHAPES[w.shape], c0 = center(w.from, w.to), cx = clamp(c0[0], 0, W), cy = clamp(c0[1], 0, H);
      const cov = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)), rot = tau => tau * w.spin;
      const eOut = edgeAt(t, D), eIn = edgeAt(t - T_C2, D);
      // once the outer edge is past every corner, the outer ring is just the screen (keeps coordinates small)
      let d = eOut > cov + w.sw + 4 ? `M-20 -20H${W + 20}V${H + 20}H-20Z` : ringD(S, cx, cy, eOut / S.min, rot(t));
      if (eIn > 0) d += ringD(S, cx, cy, eIn / S.min, rot(t - T_C2));
      show('fxWave', { d, fill: w.fill, stroke: w.stroke, 'stroke-width': w.sw });
      taus.forEach((tau, j) => { const e = edgeAt(tau, D); if (e <= 0 || e > cov + 4) return;
        copy(S.d, { transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(rot(tau) * 57.2958).toFixed(1)}) scale(${(e / S.min).toFixed(2)})`,
                    stroke: w.copy[0], 'stroke-width': w.copy[1][j % 2], opacity: w.copy[2] }); });
      FX.dbg = { k, t, cx, cy, rOut: eOut / S.min, rIn: eIn / S.min, cov, fmin: S.min };
    } else if (k === 'pagina'){
      // dark leaf sweeping diagonally from the bottom-right corner: covered where kOut <= x + y < kIn
      const L = W + H, kOut = L * (1 - posAt(t)), kIn = L * (1 - posAt(t - T_C2)), rect = [[0, 0], [W, 0], [W, H], [0, H]];
      const band = clipPoly(clipPoly(rect, p => p[0] + p[1] - kOut), p => kIn - p[0] - p[1]);
      show('fxPage', { points: ptsStr(band), fill: TOK.dark });
      const kFold = L * (1 - t / T_C1) + 110; // fold at the leading edge; unclamped so it leaves the corner after full cover
      show('fxBand', { points: ptsStr(clipPoly(band, p => kFold - p[0] - p[1])), fill: HALFTONE });
      if (kIn < L) show('fxFold', { x1: kIn, y1: 0, x2: 0, y2: kIn, stroke: TOK.onDark, 'stroke-width': 1, opacity: '0.4' });
      taus.forEach(tau => { const kk = L * (1 - posAt(tau)); if (tau <= 0 || kk <= 0) return;
        copy('M1 0L0 1', { transform: `scale(${kk.toFixed(1)})`, stroke: TOK.onDark, 'stroke-width': 1, opacity: '0.25' }); });
      FX.dbg = { k, t, cx: W, cy: H, rOut: L - kOut, rIn: L - kIn, cov: L, fmin: 1 };
    } else if (k === 'tambor'){
      // drum (revólver → ferrolho): a brass sector sweeps around the cylinder like the drum turning, and the same sweep,
      // delayed, opens the new section. Spokes ride the delayed angles and the hub keeps turning while it is covered.
      const c0 = center('drum', 'same'), cx = clamp(c0[0], 0, W), cy = clamp(c0[1], 0, H), R = D * 1.05, A0 = -Math.PI / 2;
      const aOut = 2 * Math.PI * posAt(t), aIn = 2 * Math.PI * posAt(t - T_C2), f = v => v.toFixed(1);
      const ray = a => `L${f(cx + Math.cos(A0 + a) * R)} ${f(cy + Math.sin(A0 + a) * R)}`;
      if (aOut - aIn > 1e-4){
        let d = `M${f(cx)} ${f(cy)}`; const n = Math.max(2, Math.ceil((aOut - aIn) / 0.08));
        for (let i = 0; i <= n; i++) d += ray(lerp(aIn, aOut, i / n));
        show('fxWave', { d: d + 'Z', fill: BRASS, stroke: TOK.ink, 'stroke-width': 3 });
      }
      taus.forEach(tau => { const p = posAt(tau); if (p <= 0 || p >= 1) return;
        copy(`M${f(cx)} ${f(cy)}${ray(2 * Math.PI * p)}`, { stroke: TOK.ink, 'stroke-width': 1.5, opacity: '0.7' }); });
      const hr = Math.min(W, H) * 0.07, spin = t * Math.PI * 3;
      let hub = `M${f(cx + hr)} ${f(cy)}A${f(hr)} ${f(hr)} 0 1 0 ${f(cx - hr)} ${f(cy)}A${f(hr)} ${f(hr)} 0 1 0 ${f(cx + hr)} ${f(cy)}`;
      for (let i = 0; i < 6; i++){ const a = spin + i * Math.PI / 3, x = cx + Math.cos(a) * hr * 0.58, y = cy + Math.sin(a) * hr * 0.58, r = hr * 0.2;
        hub += `M${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)}`; }
      copy(hub, { stroke: TOK.ink, 'stroke-width': 2.5, opacity: (smooth(0, 0.08, t) * (1 - smooth(0.9, 1, t))).toFixed(2) });
      FX.dbg = { k, t, cx, cy, rOut: aOut, rIn: aIn, cov: 2 * Math.PI, fmin: 1 };
    } else if (k === 'linha'){
      // paper opening from the shot line: covered where hIn <= |y - y0| <= hOut
      const [mx, my] = center('muzzle', 'same'), y = clamp(my, 0, H);
      const hOut = H * posAt(t), hIn = H * posAt(t - T_C2);
      show('fxTop', { x: -2, y: y - hOut, width: W + 4, height: hOut - hIn, fill: TOK.paper });
      show('fxBot', { x: -2, y: y + hIn, width: W + 4, height: hOut - hIn, fill: TOK.paper });
      if (t < T_C1){ // the red line runs to the edge and splits in two, riding the edges of the slit
        const x1 = lerp(mx, -20, smooth(0.15, T_C1, t)), x2 = lerp(mx, W + 20, smooth(0.02, 0.15, t)), f = v => v.toFixed(1);
        show('fxLine', { d: `M${f(x1)} ${f(y - hOut)}H${f(x2)}M${f(x1)} ${f(y + hOut)}H${f(x2)}`, stroke: TOK.red, 'stroke-width': 2.5 });
      }
      taus.forEach(tau => { const h = H * posAt(tau); if (tau <= 0 || h >= Math.max(y, H - y)) return;
        copy(`M-2 ${(y - h).toFixed(1)}H${W + 2}M-2 ${(y + h).toFixed(1)}H${W + 2}`, { stroke: TOK.sepia, 'stroke-width': 1, opacity: '0.6' }); });
      FX.dbg = { k, t, cx: mx, cy: y, rOut: hOut, rIn: hIn, cov: Math.max(y, H - y), fmin: 1 };
    } else if (k === 'reticula' || k === 'queimada'){
      fctx.clearRect(0, 0, W, H); canvasUsed = true;
      FX.dbg = { k, t, ...(k === 'reticula' ? drawHalftone : drawFire)(t, W, H) };
      // these sweeps run along the seam between the sections, so behind the veil the page is kept whole: before the
      // swap the strip of the next section that has scrolled in is painted as the old page, after it the leftover of
      // the old section is painted as the new page (drawn behind the veil, so holes and sweeps show it too)
      const ga = GEO.get(SEC[tr.a]), seam = ga.top + ga.h - scrollY, page = k === 'reticula' ? [TOK.paper, TOK.dark] : [TOK.dark, TOK.paper];
      fctx.globalCompositeOperation = 'destination-over';
      if (t < 0.5 && seam < H){ fctx.fillStyle = page[0]; fctx.fillRect(0, seam, W, H - seam); }
      if (t >= 0.5 && seam > 0){ fctx.fillStyle = page[1]; fctx.fillRect(0, 0, W, seam); }
      fctx.globalCompositeOperation = 'source-over';
    }
    if (nc) show('fxCopies');
  }
  if (canvasUsed !== fxcOn){ fxcOn = canvasUsed; fxc.style.display = canvasUsed ? 'block' : 'none'; if (!canvasUsed) fctx.clearRect(0, 0, W, H); }
  for (const el of FX.shown) if (!used.has(el)) el.style.display = 'none';
  COPIES.forEach((el, i) => { if (i >= nc && el.style.display !== 'none') el.style.display = 'none'; });
  FX.shown = used;
  const on = used.size > 0; if (on !== FX.on){ FX.on = on; FX.svg.style.display = on ? 'block' : 'none'; }
}

/* ---------- rain (puts the match out) ---------- */
const rainC = $('#rain'), rctx = rainC.getContext('2d');
let RAIN = 0, rainDrawn = false;
const DROPS = [...Array(260)].map(() => ({ x: Math.random() * 1.2, y: Math.random(), l: 0.02 + Math.random() * 0.045, v: 0.9 + Math.random() * 0.8 }));
function sizeRain(){ const d = Math.min(devicePixelRatio, 2); rainC.width = innerWidth * d; rainC.height = innerHeight * d; rctx.setTransform(d, 0, 0, d, 0, 0); rainDrawn = true; }
sizeRain(); addEventListener('resize', sizeRain);
function rainTarget(mode, tr){
  let r = 0;
  if (mode === 'mecha') r = smooth(0.68, 0.78, actP(SEC.mecha));
  if (tr?.a === 'mecha') r *= 1 - smooth(0, 0.5, tr.c);
  return r;
}
function drawRain(dt, target){
  RAIN = damp(RAIN, target, 3, dt);
  const W = innerWidth, H = innerHeight;
  if (RAIN < 0.01){ if (rainDrawn){ rctx.clearRect(0, 0, W, H); rainDrawn = false; } return; }
  rctx.clearRect(0, 0, W, H); rctx.strokeStyle = `rgba(30,26,22,${(0.34 * RAIN).toFixed(3)})`; rctx.lineWidth = 1; rctx.beginPath();
  const n = Math.floor(DROPS.length * RAIN);
  for (let i = 0; i < n; i++){
    const d = DROPS[i];
    if (!reduceMotion){ d.y += d.v * dt * 1.5; d.x -= d.v * dt * 0.27; if (d.y > 1.05){ d.y = -0.06; d.x = Math.random() * 1.25; } }
    const x = d.x * W, y = d.y * H, L = d.l * H; rctx.moveTo(x, y); rctx.lineTo(x - L * 0.18, y + L);
  }
  rctx.stroke(); rainDrawn = true;
}

/* ================= interface ================= */
$('#btnReplay')?.addEventListener('click', () => scrollToEl(SEC.hero));

/* ================= plates: era, year, name (final plate and captures) ================= */
const PLATES = [['mecha', 'c. 1450', 'Arcabuz de mecha'], ['pederneira', 'c. 1610', 'Pederneira'], ['revolver', '1836', 'Revólver'], ['ferrolho', '1886', 'Ferrolho']];

/* ================= 3D ================= */
const HAS3D = !/[?&]sem3d/.test(location.search) && !!document.createElement('canvas').getContext('webgl2');
if (!HAS3D) body.classList.add('no-webgl');
const G = HAS3D ? init3D() : null;
buildPlates();

/* ================= laço principal ================= */
let last = performance.now(), T = 0, lastPV = '';
const progEl = $('#progress');
function loop(now){ requestAnimationFrame(loop); tick(now); }
function tick(now, force){
  const dt = Math.min((now - last) / 1000, 0.05); last = now; T += dt;
  const max = docH - innerHeight;
  const pv = (max > 0 ? scrollY / max : 0).toFixed(4);
  if (pv !== lastPV){ lastPV = pv; progEl.style.transform = `scaleX(${pv})`; }
  const cls = { 'past-hero': scrollY > innerHeight * 0.55, 'hdr-dark': themeAt(40) };
  for (const [c, on] of Object.entries(cls)) if (body.classList.contains(c) !== on) body.classList.toggle(c, on);
  updateYear();
  const mode = currentMode(), sec = SEC[mode], tr = trState();
  updateBeats(sec, sec === SEC.hero ? progressOf(sec) : actP(sec)); updateHeroCopy();
  if (mode === 'teardown' && HAS3D) updateTimeline();
  drawRain(dt, rainTarget(mode, tr));
  const pts = G && (force || !document.hidden) ? G.frame(dt, T, mode, tr, RAIN) : null;
  drawFx(tr, pts); lastPts = pts;
}
let lastPts = null;
// depuração: ?debug expõe um passo manual (o painel de preview oculto não roda requestAnimationFrame)
if (/[?&]debug/.test(location.search)) window.__dbg = { step(n = 30, dt = 1 / 30){ for (let i = 0; i < n; i++){ last = performance.now() - dt * 1000; tick(performance.now(), true); } }, g: G?.dbg, tr: trState, pts: () => lastPts, fx: () => FX.dbg, tau: tlTau };
requestAnimationFrame(loop);
addEventListener('resize', () => ScrollTrigger.refresh());

/* ================= prancha final ================= */
function buildPlates(){
  const host = $('#plates');
  // static strings only (PLATES above)
  host.innerHTML = PLATES.map(([, y, n], i) =>
    `<figure class="plate"><div class="img"><img alt="Gravura em perfil, gerada do modelo 3D: ${n.toLowerCase()}, ${y}" data-i="${i}"></div><figcaption><b>${y}</b>${n}</figcaption></figure>`).join('');
  const figs = $$('.plate', host);
  if (reduceMotion) return;
  ScrollTrigger.create({ trigger: host, start: 'top 85%', once: true,
    onEnter: () => gsap.to(figs, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.14 }) });
}

/* =================================================================== */
function init3D(){
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const CAM_Z = 10;
  const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.05, 100);
  camera.position.set(0, 0, CAM_Z); scene.add(camera);

  /* ---------- materiais de gravura ---------- */
  // Cores passadas cruas (sem conversão de espaço de cor): o shader escreve direto em sRGB.
  const v3 = hex => { const c = parseInt(hex.slice(1), 16); return new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); };
  const INK = v3('#1E1A16');
  const U = { uRootInv: { value: new THREE.Matrix4() }, uDensity: { value: 20 } };
  const HATCH_VS = `
    uniform mat4 uRootInv; varying vec3 vN; varying vec3 vP;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      vP = (uRootInv * w).xyz;
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const HATCH_FS = `
    uniform vec3 uInk; uniform vec3 uFill; uniform float uTone; uniform float uDensity;
    varying vec3 vN; varying vec3 vP;
    float hatch(float c, float w){
      float aa = fwidth(c);
      float dist = 0.5 - abs(fract(c) - 0.5);
      float m = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, dist);
      return m * smoothstep(0.0, 0.06, w) * (1.0 - smoothstep(0.35, 0.7, aa));
    }
    void main(){
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 L = normalize(vec3(-0.45, 0.75, 0.55));
      float lam = max(dot(n, L), 0.0);
      float shade = uTone * (0.4 + 0.7 * lam) - pow(1.0 - abs(n.z), 3.0) * 0.22;
      float dark = clamp(1.0 - shade, 0.0, 1.0);
      float c1 = dot(vP, normalize(vec3(0.92, 0.32, 0.22))) * uDensity;
      float c2 = dot(vP, normalize(vec3(-0.3, 0.92, 0.25))) * uDensity;
      float c3 = dot(vP, normalize(vec3(0.6, -0.6, 0.5))) * uDensity * 1.3;
      float ink = max(hatch(c1, clamp((dark - 0.12) * 1.2, 0.0, 0.8)),
                  max(hatch(c2, clamp((dark - 0.42) * 1.4, 0.0, 0.75)),
                      hatch(c3, clamp((dark - 0.66) * 1.8, 0.0, 0.7))));
      vec3 fill = uFill * mix(1.0, 0.84, dark);
      gl_FragColor = vec4(mix(fill, uInk, ink), 1.0);
    }`;
  const hatchMat = (fill, tone) => new THREE.ShaderMaterial({
    uniforms: { uRootInv: U.uRootInv, uDensity: U.uDensity, uInk: { value: INK }, uFill: { value: v3(fill) }, uTone: { value: tone } },
    vertexShader: HATCH_VS, fragmentShader: HATCH_FS });
  const M = {
    metal: hatchMat('#ECE4D2', 0.86), wood: hatchMat('#DCC8A4', 0.6),
    dark: hatchMat('#C4B69C', 0.36), brass: hatchMat('#E6CC9C', 0.8), cord: hatchMat('#CDB893', 0.5),
  };
  const MATCH = new THREE.MeshBasicMaterial({ color: 0xC2412A });

  // contorno: casca invertida com espessura constante em pixels (normais suavizadas para não abrir nas quinas)
  const OUT = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uPx: { value: 1.6 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uInk: { value: INK } },
    vertexShader: `uniform float uPx; uniform vec2 uRes;
      void main(){
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 nv = normalize(normalMatrix * normal);
        vec2 p = (projectionMatrix * vec4(nv, 0.0)).xy; float l = length(p);
        if (l > 1e-5) clip.xy += (p / l) * uPx * 2.0 / uRes * clip.w;
        gl_Position = clip;
      }`,
    fragmentShader: `uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk, 1.0); }` });
  const outlineCache = new WeakMap();
  function outlineGeo(g){
    if (outlineCache.has(g)) return outlineCache.get(g);
    const o = g.clone(); o.deleteAttribute('normal'); o.deleteAttribute('uv');
    const m = mergeVertices(o, 1e-3); m.computeVertexNormals(); outlineCache.set(g, m); return m;
  }
  function mesh(geo, mat, outline = true){
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat));
    if (outline) g.add(new THREE.Mesh(outlineGeo(geo), OUT));
    return g;
  }
  // geometrias auxiliares
  const cylX = (r0, r1, len, seg = 24) => new THREE.CylinderGeometry(r1, r0, len, seg).rotateZ(-Math.PI / 2); // r0 atrás, r1 na frente
  const cylZ = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
  const tube = (pts, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 8);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const at = (geo, x, y, z) => geo.translate(x, y, z);
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -depth / 2);

  /* ---------- protagonista: peças com pivô (root) e ação (act) ---------- */
  const root = new THREE.Group(); scene.add(root);
  const PARTS = {};
  function part(name, build){
    const r = new THREE.Group(), act = new THREE.Group(); r.add(act); root.add(r);
    build(act);
    PARTS[name] = { name, root: r, act, st: { p: new THREE.Vector3(), r: new THREE.Vector3(), s: new THREE.Vector3(0.0001, 0.0001, 0.0001) }, idx: Object.keys(PARTS).length };
    r.scale.setScalar(0.0001);
  }
  const add = (act, geo, mat, outline) => { const m = mesh(geo, mat, outline); act.add(m); return m; };

  part('barrel', a => add(a, cylX(1, 0.86, 1, 28), M.metal));
  part('ramrod', a => add(a, cylX(1, 1, 1, 8), M.wood));
  // coronha de arma longa
  part('stock', a => {
    const s = new THREE.Shape();
    s.moveTo(-2.3, -0.07); s.quadraticCurveTo(-1.8, -0.02, -1.4, -0.035); s.lineTo(1.6, -0.035); s.lineTo(1.6, -0.1);
    s.quadraticCurveTo(0.2, -0.12, -0.5, -0.15); s.quadraticCurveTo(-1.0, -0.18, -1.25, -0.25);
    s.quadraticCurveTo(-1.7, -0.34, -2.3, -0.58); s.lineTo(-2.32, -0.07);
    add(a, extrude(s, 0.14), M.wood);
    add(a, box(0.04, 0.53, 0.16).translate(-2.3, -0.32, 0), M.metal); // chapa da soleira
  });
  // empunhadura de pistola com pomo
  part('grip', a => {
    const s = new THREE.Shape();
    s.moveTo(-0.32, -0.03); s.lineTo(-0.45, -0.035); s.quadraticCurveTo(-0.9, -0.05, -1.22, -0.38);
    s.quadraticCurveTo(-1.32, -0.5, -1.38, -0.56); s.lineTo(-1.22, -0.65);
    s.quadraticCurveTo(-1.02, -0.4, -0.66, -0.17); s.quadraticCurveTo(-0.45, -0.11, -0.32, -0.11);
    add(a, extrude(s, 0.13), M.wood);
    add(a, new THREE.SphereGeometry(0.12, 18, 12).translate(-1.33, -0.62, 0), M.metal);
  });
  part('lockplate', a => add(a, box(0.62, 0.15, 0.02), M.metal));
  part('pan', a => { add(a, box(0.12, 0.03, 0.08), M.metal); add(a, box(0.1, 0.012, 0.06).translate(0, 0.02, 0), M.dark, false); });
  part('serpentine', a => {
    add(a, tube([[0, 0, 0], [0.04, 0.11, 0], [0.18, 0.2, 0], [0.33, 0.17, 0]], 0.02), M.metal);
    add(a, box(0.07, 0.05, 0.04).translate(0.34, 0.18, 0), M.metal);
    add(a, tube([[0.35, 0.2, 0], [0.3, 0.32, 0.03], [0.16, 0.36, 0.05], [0.06, 0.3, 0.05], [-0.05, 0.36, 0.04]], 0.013, 30), M.cord);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), MATCH); tip.position.set(0.37, 0.165, 0); a.add(tip);
    add(a, cylZ(0.035, 0.03, 16), M.metal);
  });
  part('cock', a => {
    add(a, tube([[0, 0, 0], [0.02, 0.1, 0], [0.09, 0.17, 0], [0.15, 0.19, 0]], 0.022), M.metal);
    add(a, box(0.08, 0.06, 0.045).translate(0.16, 0.19, 0), M.metal);
    add(a, box(0.055, 0.035, 0.05).translate(0.22, 0.19, 0), M.dark);
    add(a, cylZ(0.04, 0.03, 16), M.metal);
  });
  part('frizzen', a => {
    add(a, box(0.028, 0.2, 0.055).rotateZ(0.12).translate(-0.06, 0.11, 0), M.metal);
    add(a, box(0.11, 0.014, 0.075).translate(-0.06, 0.008, 0), M.metal);
  });
  part('hammer', a => {
    add(a, tube([[-0.08, 0.12, 0], [0, 0, 0], [0.09, 0.12, 0], [0.22, 0.19, 0], [0.3, 0.17, 0]], 0.022, 30), M.metal);
    add(a, cylX(0.036, 0.036, 0.06, 14).rotateZ(Math.PI / 2).translate(0.3, 0.15, 0), M.metal);
    add(a, cylZ(0.04, 0.03, 16), M.metal);
  });
  part('frame', a => { // armação vazada: o tambor aparece entre as barras
    add(a, box(0.75, 0.04, 0.09).translate(0, 0.125, 0), M.metal); add(a, box(0.75, 0.05, 0.11).translate(0, -0.13, 0), M.metal);
    add(a, box(0.16, 0.3, 0.12).translate(-0.3, 0, 0), M.metal); add(a, box(0.14, 0.3, 0.1).translate(0.31, 0, 0), M.metal); });
  part('drum', a => {
    add(a, cylX(0.13, 0.13, 0.36, 30), M.metal);
    for (let i = 0; i < 6; i++){ const ang = i / 6 * Math.PI * 2 + Math.PI / 2;
      add(a, cylX(0.026, 0.026, 0.02, 12).translate(0.175, Math.sin(ang) * 0.075, Math.cos(ang) * 0.075), M.dark, false);
      add(a, box(0.26, 0.012, 0.03).translate(0, Math.sin(ang + Math.PI / 6) * 0.128, Math.cos(ang + Math.PI / 6) * 0.128)
        .rotateX(0), M.dark, false); }
  });
  part('receiver', a => add(a, cylX(0.078, 0.078, 0.7, 24), M.metal));
  part('bolt', a => {
    add(a, cylX(0.052, 0.052, 0.34, 18).translate(-0.06, 0, 0), M.metal);
    add(a, tube([[0, 0, 0.06], [0, 0, 0.16], [0, -0.04, 0.22], [0, -0.07, 0.24]], 0.016, 12), M.metal);
    add(a, new THREE.SphereGeometry(0.038, 14, 10).translate(0, -0.08, 0.245), M.metal);
  });
  part('mag', a => add(a, box(0.24, 0.12, 0.1), M.metal));
  part('case', a => add(a, cylX(0.024, 0.02, 0.13, 12), M.brass));
  part('trigger', a => add(a, tube([[0, 0, 0], [0.02, -0.06, 0], [-0.015, -0.11, 0]], 0.012, 10), M.metal));
  part('guard', a => add(a, new THREE.TorusGeometry(0.095, 0.012, 8, 24, Math.PI).rotateZ(Math.PI), M.metal));

  // clarões: estrela vermelha com miolo de papel
  function star(n, r0, r1){ const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++){ const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? r1 : r0; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); }
  function flashMesh(){
    const g = new THREE.Group();
    g.add(new THREE.Mesh(star(9, 1, 0.38), new THREE.MeshBasicMaterial({ color: 0xA8321F, side: THREE.DoubleSide, depthWrite: false })));
    const inner = new THREE.Mesh(star(7, 0.42, 0.2), new THREE.MeshBasicMaterial({ color: 0xF3E9D2, side: THREE.DoubleSide, depthWrite: false })); inner.position.z = 0.002; g.add(inner);
    g.visible = false; root.add(g); return g;
  }
  const FL = { muzzle: { m: flashMesh(), f: 0, size: 0.32 }, pan: { m: flashMesh(), f: 0, size: 0.13 } };

  /* ---------- eras: posição, escala e rotação de cada peça ---------- */
  const Rz = z => [0, 0, z];
  const ERAS = {
    mecha: { L: 4.4, center: [-0.1, -0.1, 0], focus: [-0.72, 0.05, 0.1], zoom: 3, muzzle: [2.12, 0, 0], pan: [-0.55, 0.04, 0.11], parts: {
      barrel: { p: [0.6, 0, 0], s: [3.0, 0.085, 0.085] }, stock: { p: [0, 0, 0] }, ramrod: { p: [0.55, -0.075, 0], s: [1.9, 0.012, 0.012] },
      lockplate: { p: [-0.8, -0.07, 0.085] }, pan: { p: [-0.55, 0.02, 0.105] }, serpentine: { p: [-0.95, -0.08, 0.115] },
      trigger: { p: [-0.95, -0.2, 0] }, guard: { p: [-0.97, -0.2, 0] } },
      labels: [['serpentine', [0.04, 0.11, 0], 'serpentina', -70, 40], ['serpentine', [0.1, 0.33, 0.05], 'mecha', -90, -30], ['pan', [0, 0.02, 0], 'caçoleta', 60, -60], ['trigger', [0, -0.08, 0], 'gatilho', 50, 40]] },
    pederneira: { L: 4.5, center: [-0.05, -0.1, 0], focus: [-0.66, 0.06, 0.1], zoom: 3, muzzle: [2.22, 0, 0], pan: [-0.55, 0.04, 0.11], parts: {
      barrel: { p: [0.65, 0, 0], s: [3.1, 0.085, 0.085] }, stock: { p: [0, 0, 0] }, ramrod: { p: [0.6, -0.075, 0], s: [1.9, 0.012, 0.012] },
      lockplate: { p: [-0.8, -0.07, 0.085] }, pan: { p: [-0.53, 0.02, 0.105] }, cock: { p: [-0.86, -0.07, 0.115] }, frizzen: { p: [-0.46, 0.02, 0.11] },
      trigger: { p: [-0.95, -0.2, 0] }, guard: { p: [-0.97, -0.2, 0] } },
      labels: [['cock', [0.06, 0.15, 0], 'cão', -60, -60], ['cock', [0.22, 0.19, 0], 'pederneira', -30, -90], ['frizzen', [-0.07, 0.17, 0], 'fuzil', 60, -60], ['pan', [0.03, 0.02, 0], 'caçoleta', 70, 30]],
      explode: { barrel: [0, 0.55, -0.1], ramrod: [0, -0.95, 0], stock: [0, -0.42, -0.1], lockplate: [0, -0.05, 0.55], cock: [-0.1, 0.32, 1.0], frizzen: [0.18, 0.4, 0.9], pan: [0.12, 0.1, 0.75], trigger: [0, -0.5, 0.35], guard: [0, -0.7, 0.2] },
      xlabels: [['barrel', [0.3, 1, 0], 'cano', 30, -50], ['stock', [-1.9, -0.3, 0], 'coronha', -30, 60], ['ramrod', [0.4, 0, 0], 'vareta', 40, 40], ['lockplate', [-0.25, 0, 0], 'chapa do fecho', -90, 50],
                 ['cock', [0.22, 0.19, 0], 'cão e pederneira', -70, -60], ['frizzen', [-0.07, 0.2, 0], 'fuzil', 50, -60], ['pan', [0.05, 0, 0], 'caçoleta', 80, 10], ['guard', [0, -0.1, 0], 'guarda-mato', 50, 50]] },
    revolver: { L: 3.0, center: [0.05, -0.2, 0], focus: [-0.2, 0.0, 0], zoom: 2.3, muzzle: [1.47, 0.05, 0], pan: [-0.01, 0.05, 0], parts: {
      barrel: { p: [0.8, 0.05, 0], s: [1.3, 0.058, 0.058] }, frame: { p: [-0.2, -0.01, 0] }, drum: { p: [-0.19, -0.025, 0] },
      grip: { p: [-0.27, -0.02, 0], r: Rz(0.25), s: 0.66 }, hammer: { p: [-0.6, 0.02, 0], r: Rz(0.0) },
      trigger: { p: [-0.36, -0.12, 0] }, guard: { p: [-0.38, -0.12, 0] } },
      labels: [['drum', [0, 0.13, 0], 'tambor', 40, -70], ['drum', [0.18, -0.075, 0], 'câmaras', 60, 50], ['hammer', [-0.08, 0.12, 0], 'cão', -50, -60], ['trigger', [0, -0.08, 0], 'gatilho', 60, 40]] },
    ferrolho: { L: 4.6, center: [0, -0.1, 0], focus: [-0.85, 0.02, 0.08], zoom: 2.6, muzzle: [2.32, 0, 0], pan: null, parts: {
      barrel: { p: [0.95, 0, 0], s: [2.7, 0.062, 0.062] }, stock: { p: [0, 0, 0] }, receiver: { p: [-0.75, 0, 0] }, bolt: { p: [-1.05, 0, 0] },
      mag: { p: [-0.62, -0.17, 0] }, case: { p: [-0.72, 0.08, 0.05], s: 0.0001 },
      trigger: { p: [-1.0, -0.2, 0] }, guard: { p: [-1.02, -0.2, 0] } },
      labels: [['bolt', [0, -0.08, 0.245], 'ferrolho', -40, 70], ['receiver', [0.15, 0.078, 0], 'culatra', 40, -70], ['mag', [0, -0.06, 0], 'depósito', 50, 50], ['barrel', [-0.4, 1, 0], 'cano', 60, -40]] },
  };
  Object.values(ERAS).forEach(E => { for (const k in E.parts) if (!PARTS[k]) console.warn('peça desconhecida', k); });

  /* ---------- partículas: faíscas (0), fumaça (1) ---------- */
  const NP = 700;
  const pg = new THREE.BufferGeometry();
  const pPos = new Float32Array(NP * 3), pSize = new Float32Array(NP), pKind = new Float32Array(NP), pAlpha = new Float32Array(NP);
  const pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP), pAge = new Float32Array(NP), pS0 = new Float32Array(NP);
  pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pg.setAttribute('aKind', new THREE.BufferAttribute(pKind, 1)); pg.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  const PU = { uScale: { value: 1 }, uInk: { value: INK }, uRed: { value: v3('#B0381F') } };
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: PU, transparent: true, depthWrite: false,
    vertexShader: `attribute float aSize; attribute float aKind; attribute float aAlpha; uniform float uScale;
      varying float vKind; varying float vAlpha;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aAlpha > 0.0 ? aSize * uScale / -mv.z : 0.0; vKind = aKind; vAlpha = aAlpha; }`,
    fragmentShader: `uniform vec3 uInk; uniform vec3 uRed; varying float vKind; varying float vAlpha;
      void main(){ vec2 c = gl_PointCoord * 2.0 - 1.0; float r = length(c); if (r > 1.0) discard;
        float aa = max(fwidth(r), 0.02);
        if (vKind < 0.5){ gl_FragColor = vec4(uRed, (1.0 - smoothstep(1.0 - aa * 2.0, 1.0, r)) * vAlpha); }
        else { float ring = 1.0 - smoothstep(0.05, 0.05 + aa * 1.5, abs(r - 0.9));
          float h = (1.0 - smoothstep(0.1, 0.1 + aa * 4.0, abs(fract((c.x + c.y) * 3.0) - 0.5))) * step(r, 0.82) * step(0.15, c.x - c.y + 0.6) * 0.6;
          gl_FragColor = vec4(uInk, max(ring, h) * vAlpha); } }` }));
  points.frustumCulled = false; root.add(points);
  let pNext = 0, pAlive = 0;
  function emit(kind, pos, vel, life, size){
    const i = pNext; pNext = (pNext + 1) % NP;
    pPos.set(pos, i * 3); pVel.set(vel, i * 3); pKind[i] = kind; pLife[i] = life; pAge[i] = 0; pS0[i] = size; pSize[i] = size; pAlpha[i] = 1;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function sparks(pos, dir, n, speed, spread){
    for (let i = 0; i < n; i++) emit(0, pos, [dir[0] * speed * rnd(0.4, 1.2) + rnd(-spread, spread), dir[1] * speed * rnd(0.4, 1.2) + rnd(-spread, spread), dir[2] * speed + rnd(-spread, spread) * 0.6], rnd(0.4, 1.1), rnd(0.018, 0.04));
  }
  function smoke(pos, dir, n, speed){
    for (let i = 0; i < n; i++) emit(1, [pos[0] + rnd(-0.03, 0.03), pos[1] + rnd(-0.03, 0.03), pos[2]], [dir[0] * speed * rnd(0.3, 1) + rnd(-0.15, 0.15), dir[1] * speed * rnd(0.3, 1) + rnd(0, 0.2), rnd(-0.1, 0.1)], rnd(1.6, 3), rnd(0.12, 0.26));
  }
  function updateParticles(dt){
    let alive = 0;
    for (let i = 0; i < NP; i++){
      if (pLife[i] <= 0){ if (pAlpha[i] !== 0) pAlpha[i] = 0; continue; }
      pAge[i] += dt; const t = pAge[i] / pLife[i];
      if (t >= 1){ pLife[i] = 0; pAlpha[i] = 0; continue; }
      alive++;
      const j = i * 3;
      if (pKind[i] === 0){ pVel[j + 1] -= 2.4 * dt; const k = Math.pow(0.35, dt); pVel[j] *= k; pVel[j + 2] *= k; pAlpha[i] = 1 - t; pSize[i] = pS0[i] * (1 - t * 0.5); }
      else { const k = Math.pow(0.12, dt); pVel[j] *= k; pVel[j + 1] = pVel[j + 1] * k + 0.22 * dt; pVel[j + 2] *= k; pSize[i] = pS0[i] * (1 + t * 2.4); pAlpha[i] = Math.pow(1 - t, 1.4) * 0.85; }
      pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt; pPos[j + 2] += pVel[j + 2] * dt;
    }
    if (alive || pAlive){ for (const k of ['position', 'aSize', 'aAlpha', 'aKind']) pg.attributes[k].needsUpdate = true; }
    pAlive = alive;
  }


  /* ---------- pólvora: três montes que viram um (e que o cursor mexe) ---------- */
  const NG = 1500, heap = new THREE.Group(); scene.add(heap);
  const gA = new Float32Array(NG * 3), gB = new Float32Array(NG * 3), gD = new Float32Array(NG * 3), gPos = new Float32Array(NG * 3), gKind = new Float32Array(NG), gDelay = new Float32Array(NG), gO = new Float32Array(NG * 2);
  const HEAPS = [{ x: -1.15, R: 0.82 }, { x: 0.45, R: 0.37 }, { x: 1.2, R: 0.29 }];
  const pile = (R, cx) => { const a = Math.random() * Math.PI * 2, r = R * Math.sqrt(Math.random()); return [cx + Math.cos(a) * r, (1 - r / R) * R * 0.75 * Math.sqrt(Math.random()), Math.sin(a) * r * 0.45]; };
  for (let i = 0; i < NG; i++){
    const f = i / NG, k = f < 0.75 ? 0 : f < 0.9 ? 1 : 2; gKind[i] = k;
    gA.set(pile(HEAPS[k].R, HEAPS[k].x), i * 3); gB.set(pile(1.0, 0), i * 3); gDelay[i] = Math.random() * 0.35;
    const d = new THREE.Vector3(gB[i * 3], gB[i * 3 + 1] - 0.15, gB[i * 3 + 2]).normalize().multiplyScalar(rnd(1.4, 3.2)); gD.set([d.x, d.y + rnd(0, 0.8), d.z], i * 3);
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(gPos, 3)); hg.setAttribute('aKind', new THREE.BufferAttribute(gKind, 1));
  const HU = { uScale: { value: 1 }, uBurst: { value: 0 }, uC0: { value: v3('#EAE0CB') }, uC1: { value: v3('#857560') }, uC2: { value: v3('#C9A85A') }, uRed: { value: v3('#C2412A') } };
  const grains = new THREE.Points(hg, new THREE.ShaderMaterial({
    uniforms: HU, transparent: true, depthWrite: false,
    vertexShader: `attribute float aKind; uniform float uScale; varying float vK;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (aKind < 0.5 ? 0.05 : 0.042) * uScale / -mv.z; vK = aKind; }`,
    fragmentShader: `uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uRed; uniform float uBurst; varying float vK;
      void main(){ vec2 c = gl_PointCoord * 2.0 - 1.0; float r = length(c); if (r > 1.0) discard; float aa = max(fwidth(r), 0.05);
        vec3 col = vK < 0.5 ? uC0 : vK < 1.5 ? uC1 : uC2;
        float a = vK < 0.5 ? 1.0 - smoothstep(0.2, 0.2 + aa, abs(r - 0.72)) : 1.0 - smoothstep(1.0 - aa, 1.0, r);
        if (uBurst > 0.0){ col = mix(col, uRed, smoothstep(0.0, 0.35, uBurst)); a = max(a, (1.0 - smoothstep(1.0 - aa, 1.0, r)) * smoothstep(0.0, 0.3, uBurst)); }
        gl_FragColor = vec4(col, a * (1.0 - smoothstep(0.55, 1.0, uBurst))); }` }));
  grains.frustumCulled = false; heap.add(grains);
  const heapFlash = flashMesh(); root.remove(heapFlash); heap.add(heapFlash); heapFlash.position.set(0, 0.35, 0.1);
  function updateHeap(p, dt, ptr){
    const mix = smooth(0.36, 0.64, p), burst = smooth(0.8, 0.97, p), b = burst * burst, decay = Math.exp(-1.4 * dt);
    for (let i = 0; i < NG; i++){
      const t = smooth(gDelay[i], gDelay[i] + 0.65, mix), j = i * 3, o = i * 2;
      const x = lerp(gA[j], gB[j], t) + gD[j] * b, y = lerp(gA[j + 1], gB[j + 1], t) + gD[j + 1] * b;
      if (ptr){
        const dx = x + gO[o] - ptr.x, dy = y + gO[o + 1] - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < 0.1 && d2 > 1e-6){ const d = Math.sqrt(d2), f = (0.32 - d) * 7 * dt; gO[o] += dx / d * f + ptr.vx * (0.32 - d) * 0.5; gO[o + 1] += Math.abs(dy / d * f) + Math.abs(ptr.vy) * (0.32 - d) * 0.3; }
      }
      gO[o] *= decay; gO[o + 1] *= decay;
      gPos[j] = x + gO[o]; gPos[j + 1] = y + gO[o + 1]; gPos[j + 2] = lerp(gA[j + 2], gB[j + 2], t) + gD[j + 2] * b;
    }
    hg.attributes.position.needsUpdate = true; HU.uBurst.value = burst;
    const fl = Math.sin(clamp(burst * 1.6) * Math.PI);
    heapFlash.visible = fl > 0.02; heapFlash.scale.setScalar(fl * 1.3); heapFlash.rotation.z = burst * 0.6;
  }

  /* ---------- pixels da tela → mundo ---------- */
  const viewH = () => 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const anchor = (cx, cy, rpx) => {
    const h = viewH(), w = h * camera.aspect, ppu = innerHeight / h;
    return { x: (cx / innerWidth - 0.5) * w, y: -(cy / innerHeight - 0.5) * h, s: rpx / ppu };
  };

  /* ---------- gestos: cada ato tem o seu ---------- */
  // click: tap fires, drag turns · cock: drag pulls the hammer back, release fires · bolt: drag works the bolt
  const GEST = { hero: 'click', mecha: 'click', pederneira: 'cock', revolver: 'click', ferrolho: 'bolt' };
  const user = { yaw: 0, pitch: 0, vy: 0, vp: 0, on: false, x: 0, y: 0, moved: 0, t0: 0 };
  const GS = { mode: 'click', tension: 0, tensionFire: 0, bolt: 0, shots: 0, reload: 0 };
  const usedHint = new Set();
  for (const st of $$('.hero-stage, .ato-stage:not(.still)')){
    st.addEventListener('pointerdown', e => {
      user.on = true; user.x = e.clientX; user.y = e.clientY; user.moved = 0; user.t0 = performance.now(); st.setPointerCapture(e.pointerId);
      GS.mode = GEST[curMode] || 'click';
    });
    st.addEventListener('pointermove', e => {
      if (!user.on) return; const dx = e.clientX - user.x, dy = e.clientY - user.y; user.x = e.clientX; user.y = e.clientY;
      user.moved += Math.abs(dx) + Math.abs(dy);
      switch (GS.mode){
        case 'cock': if (!ACT.on){ GS.tension = clamp(GS.tension + (Math.abs(dx) + Math.abs(dy)) / 170); usedHint.add('pederneira'); } break;
        case 'bolt': if (!ACT.on){ GS.bolt = clamp(GS.bolt + (Math.abs(dx) + Math.abs(dy) * 0.5) / 340); usedHint.add('ferrolho');
          if (GS.bolt >= 1){ GS.bolt = 0; fire(true, { end: 0.3, dur: 2 }); } } break;
        default: user.vy = dx * 0.012; user.vp = dy * 0.008;
      }
    });
    st.addEventListener('pointerup', () => {
      if (!user.on) return; user.on = false;
      const tap = user.moved < 8 && performance.now() - user.t0 < 500;
      if (GS.mode === 'cock' && GS.tension > 0.25){ GS.tensionFire = GS.tension; GS.tension = 0; fire(true, { dur: 2.6 * (1 - 0.45 * GS.tensionFire) }); }
      else if (tap) fire(true);
    });
    st.addEventListener('pointercancel', () => { user.on = false; });
    st.addEventListener('keydown', e => {
      const k = e.key;
      if (k === ' ' || k === 'Enter') fire(true);
      else if (k === 'ArrowLeft') user.vy -= 0.3; else if (k === 'ArrowRight') user.vy += 0.3;
      else if (k === 'ArrowUp') user.vp -= 0.2; else if (k === 'ArrowDown') user.vp += 0.2;
      else return;
      e.preventDefault();
    });
  }

  /* ---------- acionar o mecanismo ---------- */
  const ACT = { on: false, a: 1, prev: 1, end: 1, dur: 2.6, drum: 0, fail: false };
  const autoFired = new Set(['pederneira', 'revolver']);
  let curMode = 'hero', curEra = 'pederneira', rainNow = 0, failMsg = 0, HOT = null;
  function fire(byUser, o = {}){
    if (!(curMode in GEST)) return; // teardown has no gesture
    if (ACT.on && ACT.a < 0.85) return;
    if (curEra === 'revolver' && (GS.reload > 0 || GS.shots >= 6)) return;
    ACT.on = true; ACT.a = o.start ?? 0; ACT.prev = ACT.a; ACT.end = o.end ?? 1; ACT.dur = o.dur ?? (curEra === 'revolver' ? 1.1 : 2.6);
    ACT.fail = curEra === 'mecha' && rainNow > 0.5;
    if (curEra === 'revolver') GS.shots++;
    if (byUser) usedHint.add(curEra === 'mecha' && rainNow > 0.5 ? 'mecha-chuva' : curMode);
  }
  function onActEnd(){
    GS.tensionFire = 0;
    if (curEra === 'revolver' && GS.shots >= 6) GS.reload = 1;
  }
  const crossed = t => ACT.on && ACT.prev < t && ACT.a >= t;
  function flash(which, f = 1){ FL[which].f = Math.max(FL[which].f, f); }
  const RED = new THREE.Color(0xC2412A), ASH = new THREE.Color(0x5E5850);
  function boltPose(a){
    const P = PARTS;
    P.bolt.act.rotation.x = -1.2 * (eo(seg(a, 0.3, 0.38)) - eo(seg(a, 0.74, 0.82)));
    P.bolt.act.position.x = -0.32 * (eo(seg(a, 0.4, 0.52)) - eo(seg(a, 0.6, 0.72)));
    const ct = seg(a, 0.5, 0.86), on = a > 0.5 && a < 0.86;
    P.case.act.position.set(0.25 * ct, 1.5 * ct - 1.9 * ct * ct, 0.9 * ct); P.case.act.rotation.set(ct * 9, ct * 4, ct * 6);
    P.case.root.scale.setScalar(on ? 1 : 0.0001); P.case.root.visible = on;
  }
  function poseAct(era, a){
    for (const P of Object.values(PARTS)){ P.act.position.set(0, 0, 0); P.act.rotation.set(0, 0, 0); }
    const E = ERAS[era], m = E.muzzle, pan = E.pan, P = PARTS;
    switch (era){
      case 'mecha': {
        P.serpentine.act.rotation.z = lerp(0.25, -0.3, eo(seg(a, 0, 0.18)) - eo(seg(a, 0.6, 0.95)));
        if (ACT.fail){ if (crossed(0.2)){ smoke(pan, [0, 1, 0], 3, 0.3); failMsg = 2.6; } break; }
        if (crossed(0.2)){ flash('pan'); sparks(pan, [0, 1, 0.2], 16, 1, 0.35); smoke(pan, [0, 1, 0], 4, 0.6); }
        if (crossed(0.3)){ flash('muzzle'); sparks(m, [1, 0.05, 0], 30, 2.8, 0.5); smoke(m, [1, 0.1, 0], 14, 1.2); }
        break;
      }
      case 'pederneira': {
        const t0 = 0.45 + (ACT.on ? GS.tensionFire : GS.tension) * 0.45;
        P.cock.act.rotation.z = lerp(t0, -0.35, ei(seg(a, 0, 0.1))) + (0.45 + 0.35) * eo(seg(a, 0.7, 0.9)) * (a > 0.1 ? 1 : 0);
        P.frizzen.act.rotation.z = -1.0 * (eo(seg(a, 0.08, 0.2)) - eo(seg(a, 0.75, 0.95)));
        if (crossed(0.09)) sparks([-0.56, 0.12, 0.13], [0.1, -0.4, 0.4], Math.round(24 * (1 + GS.tensionFire)), 0.9 + GS.tensionFire, 0.5);
        if (crossed(0.16)){ flash('pan'); smoke(pan, [0, 1, 0], 5, 0.6); }
        if (crossed(0.26)){ flash('muzzle'); sparks(m, [1, 0.05, 0], 30, 2.8, 0.5); smoke(m, [1, 0.1, 0], 14, 1.2); }
        break;
      }
      case 'revolver': {
        P.hammer.act.rotation.z = 0.75 * (eo(seg(a, 0, 0.3)) - ei(seg(a, 0.38, 0.44)));
        P.drum.act.rotation.x = -(ACT.drum + eo(seg(a, 0, 0.3)) + (GS.reload > 0 ? (1 - GS.reload) * 12 : 0)) * Math.PI / 3;
        if (crossed(0.44)){ flash('muzzle'); flash('pan', 0.5); sparks(m, [1, 0.05, 0], 24, 2.8, 0.45); smoke(m, [1, 0.1, 0], 6, 1); }
        if (crossed(0.99)) ACT.drum = (ACT.drum + 1) % 6;
        break;
      }
      case 'ferrolho': {
        if (crossed(0.06)){ flash('muzzle', 0.7); sparks(m, [1, 0.05, 0], 14, 3, 0.3); }
        boltPose(!ACT.on && GS.bolt > 0 ? lerp(0.3, 0.86, GS.bolt) : a);
        break;
      }
    }
  }

  /* ---------- modos: cada ato devolve o alvo ---------- */
  const MODE_ERA = { hero: 'pederneira', polvora: 'pederneira', mecha: 'mecha', pederneira: 'pederneira', teardown: 'pederneira', revolver: 'revolver', ferrolho: 'ferrolho', final: 'ferrolho' };
  const stageOf = sec => $('.ato-stage', sec);
  const lerpArr = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const scale3 = c => Array.isArray(c?.s) ? c.s : [c?.s ?? 1, c?.s ?? 1, c?.s ?? 1];
  function fit(r, E, frac){
    const mob = isMobile();
    const wpx = Math.min(r.width * frac, r.height * (mob ? 2.6 : 3.4) * frac);
    return anchor(r.left + r.width / 2, r.top + r.height / 2, wpx / E.L);
  }
  function eraMode(name, o = {}){
    const sec = SEC[name], p = actP(sec), era = MODE_ERA[name], E = ERAS[era], z = o.z || [0.26, 0.42, 0.62, 0.76], tw = o.turn || [0.7, 0.9];
    const a = fit(stageRect(stageOf(sec)), E, o.frac || 0.92);
    const zoomT = smooth(z[0], z[1], p) - smooth(z[2], z[3], p), turn = smooth(tw[0], tw[1], p);
    return { era, vis: 1, ax: a.x, ay: a.y, s: a.s * lerp(1, E.zoom, zoomT) * lerp(1, 0.86, turn), F: lerpArr(E.center, E.focus, zoomT),
             yaw: lerp(0, -0.6, turn), pitch: lerp(0.05, 0.32, turn), explode: 0, zoomT, p, labels: zoomT > 0.75 ? E.labels : null, lblA: smooth(0.75, 0.95, zoomT) };
  }
  const MODES = {
    hero(){
      const p = progressOf(SEC.hero), E = ERAS.pederneira, a = fit(stageRect($('#heroStage')), E, isMobile() ? 0.84 : 0.95);
      const aim = smooth(0.1, 0.36, p), tilt = reduceMotion || user.on ? 0 : 1;
      const sway = reduceMotion ? -0.3 : Math.sin(T * 0.35) * 0.3 - 0.2;
      return { era: 'pederneira', vis: 1, ax: a.x, ay: a.y, s: a.s * (1 + aim * 0.14), F: E.center, explode: 0, zoomT: 0, p,
               yaw: lerp(sway, -0.42, aim) + (PTR.nx - 0.5) * 0.5 * tilt * (1 - aim), pitch: lerp(0.14, 0.1, aim) + (PTR.ny - 0.5) * 0.3 * tilt * (1 - aim) };
    },
    polvora(){ const E = ERAS.pederneira; return { era: 'pederneira', vis: 0, ax: 0, ay: 0, s: 0.0001, F: E.center, yaw: 0, pitch: 0, explode: 0, zoomT: 0, heap: true, p: progressOf(SEC.polvora) }; },
    final(){ const E = ERAS.ferrolho; return { era: 'ferrolho', vis: 0, ax: 0, ay: -3, s: 0.0001, F: E.center, yaw: 0, pitch: 0, explode: 0, zoomT: 0 }; },
  };
  for (const k of ['mecha', 'pederneira', 'revolver', 'ferrolho']) MODES[k] = () => eraMode(k);
  // mecha (mirror layout): longer zoom windows, the muzzle sweeps a long way while the lock comes close
  MODES.mecha = () => eraMode('mecha', { z: [0.2, 0.42, 0.6, 0.78] });

  // pederneira: câmera lenta, a rolagem é o relógio do disparo
  MODES.pederneira = () => {
    const t = eraMode('pederneira', { z: [0.24, 0.32, 0.84, 0.9], turn: [0.88, 0.98] }), p = t.p;
    if (p > 0.3 && p < 0.8) t.scrubA = p < 0.7 ? seg(p, 0.33, 0.68) * 0.3 : lerp(0.3, 1, seg(p, 0.7, 0.8));
    t.clock = p > 0.3 && p < 0.74 ? seg(p, 0.33, 0.68) : null;
    if (t.clock != null) t.labels = null;
    t.hint = t.zoomT > 0.8 && p > 0.76;
    return t;
  };
  // revólver: vitrine giratória, a rolagem dá uma volta completa na peça
  MODES.revolver = () => {
    const sec = SEC.revolver, p = actP(sec), E = ERAS.revolver, a = fit(stageRect(stageOf(sec)), E, 0.8), spin = smooth(0.1, 0.9, p), mid = Math.sin(spin * Math.PI);
    return { era: 'revolver', vis: 1, ax: a.x, ay: a.y, s: a.s * (1 + mid * 0.25), F: E.center, yaw: -spin * Math.PI * 2, pitch: 0.1 + mid * 0.22,
             explode: 0, zoomT: 0, p, labels: null, hint: p > 0.12 && p < 0.9, yawL: 12 };
  };
  // teardown: vertical timeline (not pinned). tau (fractional card index) drives everything. The gun explodes; on each
  // part card the camera closes in on that part until it fills a good share of the screen (the rest of the gun clears
  // the frame), and the part spins with the scroll, one full turn per card (2π ≡ 0, so card to card it is continuous in
  // both directions; about 1.4 turns per second at a brisk scroll) and leans toward the pointer. Between cards the camera pulls back. Then the gun reassembles,
  // turns to the reader and fires.
  const TD_GROUP = { frizzen: ['frizzen', 'pan'], guard: ['guard', 'trigger'] }; // cards that show two parts
  const TD_LIFT = [0, 0.05, 0.35];
  const TD_TILT = 0.35; // the spinning part leans toward the camera so its top face reads
  const TD_ZMAX = 10;   // largest close-up factor over the exploded view
  const XPT = Object.fromEntries(ERAS.pederneira.xlabels.map(([n, pt]) => [n, pt])); // part → label point
  const TD = { asm: TL.findIndex(it => it.step === 'assemble'), turn: TL.findIndex(it => it.step === 'turn'),
               first: TL.findIndex(it => it.part), last: TL.findLastIndex(it => it.part) };
  // local bounding box of each part's geometry: spin pivot and close-up size
  const BOX = {};
  for (const P of Object.values(PARTS)){
    const b = new THREE.Box3();
    P.act.traverse(o => { if (o.isMesh && o.material !== OUT){ o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } });
    BOX[P.name] = { c: b.getCenter(new THREE.Vector3()).toArray(), size: b.getSize(new THREE.Vector3()).toArray() };
  }
  // pointer lean (radians): target (tx, ty) and damped value (x, y). Mouse: hovering the section tilts the part toward
  // the pointer. Touch: a sideways drag turns it (the section is touch-action: pan-y, so vertical swipes still scroll).
  const TDP = { x: 0, y: 0, tx: 0, ty: 0, drag: false, lx: 0 };
  if (SEC.teardown){
    const st = SEC.teardown, release = () => { TDP.drag = false; TDP.tx = TDP.ty = 0; };
    st.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse'){ TDP.tx = (e.clientX / innerWidth - 0.5) * 1.6; TDP.ty = (e.clientY / innerHeight - 0.5) * 1.0; }
      else if (TDP.drag){ TDP.tx = clamp(TDP.tx + (e.clientX - TDP.lx) * 0.012, -2.5, 2.5); TDP.lx = e.clientX; }
    }, { passive: true });
    st.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse'){ TDP.drag = true; TDP.lx = e.clientX; } }, { passive: true });
    st.addEventListener('pointerleave', release, { passive: true });
    for (const ev of ['pointerup', 'pointercancel']) st.addEventListener(ev, e => { if (e.pointerType !== 'mouse') release(); }, { passive: true });
  }
  MODES.teardown = () => {
    const E = ERAS.pederneira, tau = tlTau(), mob = isMobile(), W = innerWidth, H = innerHeight;
    const explode = smooth(-0.6, 0.6, tau) * (1 - smooth(TD.asm - 0.8, TD.asm - 0.05, tau)), turn = smooth(TD.turn - 0.5, TD.turn + 0.3, tau);
    // mobile: the model lives in the top band, above the cards (which fade before 0.5H)
    const cy = H * (mob ? 0.25 : 0.5);
    const base = anchor(W / 2, cy, (mob ? 0.92 * W : Math.min(0.44 * W, 1.1 * H)) / E.L / (1 + 0.35 * explode));
    const closePx = mob ? Math.min(0.8 * W, 0.4 * H) : Math.min(0.4 * W, 0.66 * H); // diameter of the part in close-up
    let F = E.center, logS = 0, kMax = 0;
    // the rest of the gun stays out of the frame through the part cards; a part is present from half a card before its
    // own card to half a card after it, so the previous part leaves while the next one comes in. After the last part
    // the gun comes back only once the camera has pulled out (a far part flying in under a deep zoom moves too fast).
    const seg = smooth(TD.first - 0.55, TD.first - 0.05, tau) * (1 - smooth(TD.last + 0.4, TD.last + 1, tau)), present = {};
    const focus = {}, marks = [], spins = [];
    TL.forEach((it, i) => {
      const x = tau - i;
      if (!it.part || !E.parts[it.part] || Math.abs(x) >= 0.9) return;
      const k = 1 - smooth(0.05, 0.55, Math.abs(x)), members = TD_GROUP[it.part] || [it.part];
      // group center (root space, at the exploded targets) and the radius that has to fit in closePx
      const cs = members.map(n => { const c = E.parts[n], ex = E.explode[n] || [0, 0, 0], sc = scale3(c), b = BOX[n];
        return { p: [0, 1, 2].map(j => c.p[j] + ex[j] * explode + sc[j] * b.c[j] + TD_LIFT[j] * k), r: 0.5 * Math.hypot(...b.size.map((v, j) => v * sc[j])) }; });
      const C = [0, 1, 2].map(j => cs.reduce((a, m) => a + m.p[j], 0) / cs.length);
      const R = Math.max(...cs.map(m => Math.hypot(m.p[0] - C[0], m.p[1] - C[1], m.p[2] - C[2]) + m.r));
      F = lerpArr(F, C, k);
      // capped so the zoom never outruns the scroll (≤ ~15% per 12 px step at the steepest point)
      logS += k * Math.log(clamp(closePx / (2 * R) / (base.s * innerHeight / viewH()), 1, TD_ZMAX));
      members.forEach(n => { focus[n] = k; });
      const ang = clamp((x + 0.55) / 1.1) * Math.PI * 2; // 0 … 2π: rest pose at both ends (half a turn, the far side, at the center)
      spins.push({ members, yaw: ang + TDP.x * k, pitch: (TD_TILT + TDP.y) * k });
      kMax = Math.max(kMax, k);
      const pr = 1 - smooth(0.45, 0.9, Math.abs(x));
      members.forEach(n => { present[n] = Math.max(present[n] || 0, pr); });
      if (k > 0.02) marks.push({ i, a: k });
    });
    const sway = reduceMotion ? 0 : Math.sin(T * 0.4) * 0.05 * (1 - turn) * (1 - kMax);
    const s = base.s * Math.exp(logS) * lerp(1, 1.15, turn);
    // the rest of the gun moves out from the aim point while it shrinks: a quarter of the screen diagonal (in root units
    // at this zoom), a pace the eye can follow
    const away = seg > 0.001 ? { C: F, all: seg, w: Object.fromEntries(Object.entries(present).map(([n, v]) => [n, seg * (1 - v)])),
                                 push: Math.max(1, 0.25 * Math.hypot(W, H) * viewH() / innerHeight / s) } : null;
    return { era: 'pederneira', vis: 1, ax: base.x, ay: base.y, s, F, yaw: lerp(-0.1, -1.2, turn) + sway,
             pitch: lerp(0.12, 0.06, turn), explode, zoomT: clamp(logS / Math.log(3)), sBase: base.s, p: tau, dark: true, labels: null,
             focus, marks, spins, away };
  };

  /* ---------- transições aplicadas ao protagonista ---------- */
  function applyTr(tr, tgt, mode){
    if (!tr || (tr.c <= 0 && tr.u >= 1)) return;
    const inA = mode === tr.a, c = tr.c, u = tr.u;
    tgt.lockW = inA ? smooth(0, 0.15, c) : 1 - smooth(0.85, 1, u); // a trava entra e sai aos poucos, nos dois sentidos da rolagem
    if (!inA) return;
    switch (tr.k){
      case 'cano': { // the camera dives into the muzzle
        const k = smooth(0, 0.9, c), E = ERAS[tgt.era], ca = anchor(innerWidth / 2, innerHeight / 2, 1);
        tgt.yaw = lerp(tgt.yaw, -Math.PI / 2, k); tgt.pitch = lerp(tgt.pitch, 0, k); tgt.F = lerpArr(tgt.F, E.muzzle, k);
        tgt.s *= 1 + Math.pow(k, 3) * 10; tgt.ax = lerp(tgt.ax, ca.x, k); tgt.ay = lerp(tgt.ay, ca.y, k); tgt.zoomT *= 1 - k; tgt.labels = null; tgt.lock = true;
        break; }
      case 'shot': // the reassembled gun, facing the reader, fires: muzzle flash at c≈0.08, as the star is born there
        tgt.scrubA = seg(c, 0, 0.12) * 0.4; tgt.s *= 1 + 0.06 * Math.sin(Math.PI * seg(c, 0.05, 0.3)); tgt.lock = true; tgt.labels = null; break;
      case 'pagina': tgt.labels = null; break;
      case 'tambor': tgt.scrubA = lerp(0.3, 0.5, seg(c, 0, 0.22)); tgt.labels = null; break;
      case 'linha': tgt.scrubA = seg(c, 0, 0.1) * 0.1; tgt.labels = null; break;
    }
  }

  /* ---------- rótulos ---------- */
  const lblHost = $('#labels'), svg = $('#lblSvg');
  const LBL = [...Array(8)].map(() => {
    const div = document.createElement('div'); div.className = 'lbl'; lblHost.appendChild(div);
    const line = document.createElementNS(SVGNS, 'line'), dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', 2.5);
    for (const el of [div, line, dot]) el.style.opacity = 0; // hidden until placed (a bare dot would sit at 0,0)
    svg.append(line, dot); return { div, line, dot, txt: '', shown: false };
  });
  const tmpV = new THREE.Vector3();
  function placeLabel(L, x, y, dx, dy, txt, alpha){
    if (L.txt !== txt){ L.div.textContent = txt; L.txt = txt; L.w = 0; }
    if (!L.w) L.w = L.div.offsetWidth;
    const tx = clamp(dx < 0 ? x + dx - L.w - 6 : x + dx + 6, 22, innerWidth - L.w - 22), ty = y + dy - 9;
    L.div.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
    for (const el of [L.div, L.line, L.dot]) el.style.opacity = alpha.toFixed(2);
    L.line.setAttribute('x1', x.toFixed(1)); L.line.setAttribute('y1', y.toFixed(1)); L.line.setAttribute('x2', (x + dx).toFixed(1)); L.line.setAttribute('y2', (y + dy).toFixed(1));
    L.dot.setAttribute('cx', x.toFixed(1)); L.dot.setAttribute('cy', y.toFixed(1)); L.shown = true;
  }
  const hideLabel = L => { if (L.shown){ for (const el of [L.div, L.line, L.dot]) el.style.opacity = 0; L.shown = false; } };
  function updateLabels(list, alpha, dark){
    if (lblHost.classList.contains('on-dark') !== !!dark) lblHost.classList.toggle('on-dark', !!dark);
    const k = isMobile() ? 0.7 : 1;
    LBL.forEach((L, i) => {
      const it = list?.[i];
      if (!it || alpha < 0.02){ hideLabel(L); return; }
      const [pn, pt, txt, dx, dy] = it;
      PARTS[pn].act.localToWorld(tmpV.set(...pt)); tmpV.project(camera);
      placeLabel(L, (tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight, dx * k, dy * k, txt, alpha);
    });
  }
  const HEAP_LBL = [[-1.15, 0.62, 'salitre · 75%', 24, -70], [0.45, 0.28, 'carvão · 15%', -6, -82], [1.2, 0.22, 'enxofre · 10%', -24, -56]];
  function updateHeapLabels(a1, a2){
    const list = a1 > 0.02 ? HEAP_LBL : a2 > 0.02 ? [[0, 0.8, 'pólvora negra', 60, -60]] : null, alpha = list === HEAP_LBL ? a1 : a2;
    lblHost.classList.add('on-dark');
    LBL.forEach((L, i) => {
      const it = list?.[i]; if (!it){ hideLabel(L); return; }
      heap.localToWorld(tmpV.set(it[0], it[1], 0)); tmpV.project(camera);
      placeLabel(L, (tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight, it[3], it[4], it[2], alpha);
    });
  }

  /* ---------- timeline marks: a dot on the part and a line to its card ---------- */
  const MARKS = [...Array(3)].map(() => {
    const line = document.createElementNS(SVGNS, 'line'), dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', 3.5);
    line.style.opacity = dot.style.opacity = 0; // hidden until placed
    svg.append(line, dot); return { line, dot, on: false };
  });
  function updateMarks(list){
    const mob = isMobile();
    MARKS.forEach((mk, j) => {
      const it = list?.[j], card = it && TL[it.i];
      const p = card && scr(PARTS[card.part].act.localToWorld(tmpV.set(...(XPT[card.part] || [0, 0, 0]))));
      const a = p ? it.a * (card.op === '' ? 1 : +card.op) : 0;
      if (a < 0.02){ if (mk.on){ mk.line.style.opacity = mk.dot.style.opacity = 0; mk.on = false; } return; }
      const top = card.top - scrollY, ex = mob ? card.left + 24 : card.right ? card.left : card.left + card.w, ey = mob ? top : top + 28;
      attrs(mk.line, { x1: p[0], y1: p[1], x2: ex, y2: ey }); attrs(mk.dot, { cx: p[0], cy: p[1] });
      mk.line.style.opacity = mk.dot.style.opacity = a.toFixed(2); mk.on = true;
    });
  }
  // cursor on a card lifts its part (mouse only; the cards are plain text, not controls)
  for (const it of TL) if (it.part){
    it.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') HOT = it.part; }, { passive: true });
    it.el.addEventListener('pointerleave', () => { if (HOT === it.part) HOT = null; }, { passive: true });
  }

  /* ---------- dica de gesto e munição ---------- */
  const hintEl = $('#fireHint'), ammoEl = $('#ammo'), ammoDots = $$('#ammo i');
  const HINTS = { polvora: 'Mexa a pólvora com o cursor', mecha: 'Clique para acender a mecha', 'mecha-chuva': 'Tente acender na chuva',
                  pederneira: 'Puxe o cão arrastando · solte', clock: 'Role devagar: o tiro em câmera lenta',
                  revolver: 'Seis tiros · clique rápido', ferrolho: 'Arraste para manejar o ferrolho' };
  let hintShown = false, hintPos = '', hintTxt = '', ammoKey = '';
  function updateHint(mode, tgt, tr){
    let key = null;
    if (failMsg > 0) key = 'falhou';
    else if (tr && tr.c > 0.05 && tr.u < 0.95) key = null;
    else if (mode === 'polvora' && tgt.p > 0.04 && tgt.p < 0.62 && !usedHint.has('polvora')) key = 'polvora';
    else if (mode === 'mecha' && rainNow > 0.5 && !usedHint.has('mecha-chuva')) key = 'mecha-chuva';
    else if (mode === 'pederneira' && tgt.clock != null && tgt.clock < 0.2) key = 'clock';
    else if ((tgt.hint ?? tgt.zoomT > 0.8) && HINTS[mode] && !usedHint.has(mode) && !ACT.on) key = mode;
    const txt = key === 'falhou' ? 'A chuva apagou a mecha' : key ? HINTS[key].replace('com o cursor', isMobile() ? 'com o dedo' : 'com o cursor') : '';
    if (txt && txt !== hintTxt){ hintEl.textContent = txt; hintTxt = txt; hintPos = ''; }
    const want = !!key;
    if (want !== hintShown){ hintShown = want; hintEl.classList.toggle('show', want); }
    const st = stageOf(SEC[mode]);
    if (want && st){
      const r = stageRect(st), pos = `translate(${(r.left + r.width / 2 - hintEl.offsetWidth / 2).toFixed(0)}px, ${(r.top + r.height - 10).toFixed(0)}px)`;
      if (pos !== hintPos){ hintPos = pos; hintEl.style.transform = pos; }
    }
    // munição do revólver: seis pontos que se esvaziam
    const showAmmo = mode === 'revolver' && tgt.p > 0.3 && tgt.p < 0.95 && !(tr && tr.c > 0.05);
    const ak = showAmmo ? `${GS.shots}|${GS.reload > 0}` : 'off';
    if (ak !== ammoKey){
      ammoKey = ak; ammoEl.classList.toggle('show', showAmmo);
      ammoDots.forEach((d, i) => d.classList.toggle('spent', i < GS.shots && !(GS.reload > 0 && GS.reload < 0.5)));
      if (showAmmo){ const r = stageRect(stageOf(SEC.revolver)); ammoEl.style.transform = `translate(${(r.left + r.width / 2 - 50).toFixed(0)}px, ${(r.top + 10).toFixed(0)}px)`; }
    }
  }

  /* ---------- relógio da câmera lenta ---------- */
  const clockEl = $('#clock'), clockB = $('#clock b'), clockEm = $('#clock em');
  let clockKey = '';
  function updateClock(k){
    const on = k != null, ms = on ? Math.round(k * 60) : 0, a = on ? k * 0.3 : 0;
    const txt = a < 0.09 ? 'o cão cai' : a < 0.16 ? 'a pedra risca o fuzil' : a < 0.26 ? 'a escorva acende' : 'a carga dispara';
    const key = on + '|' + ms + '|' + txt; if (key === clockKey) return; clockKey = key;
    clockEl.classList.toggle('on', on); clockB.textContent = ms; clockEm.textContent = txt;
  }

  /* ---------- estado e quadro ---------- */
  const S = { ax: 0, ay: 0, s: 0.0001, F: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, explode: 0, zoomT: 0 };
  const q = new THREE.Quaternion(), qr = new THREE.Quaternion(), eul = new THREE.Euler(), tmp = new THREE.Vector3(), XAXIS = new THREE.Vector3(1, 0, 0);
  const qs = new THREE.Quaternion(), eul2 = new THREE.Euler(), pv = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  function applyParts(era, dt, explode, snap, X = {}){
    const E = ERAS[era];
    for (const P of Object.values(PARTS)){
      const c = E.parts[P.name], ex = E.explode?.[P.name], fk = X.focus?.[P.name] || 0, hot = HOT === P.name && explode > 0.3 && fk < 0.05;
      const tp = c ? c.p : null, sc = c ? scale3(c) : [0.0001, 0.0001, 0.0001];
      const tr = c?.r ?? [0, 0, 0], lam = 5 + (P.idx % 5) * 0.9;
      // the part in focus on the timeline steps forward (TD_LIFT, same offset the camera aims at)
      if (tp) for (let k = 0; k < 3; k++){ const v = tp[k] + (ex ? ex[k] * explode : 0) + (hot ? [0, 0.14, 0.5][k] : 0) + TD_LIFT[k] * fk; P.st.p.setComponent(k, snap ? v : damp(P.st.p.getComponent(k), v, lam, dt)); }
      for (let k = 0; k < 3; k++){
        P.st.s.setComponent(k, snap ? sc[k] : damp(P.st.s.getComponent(k), sc[k], lam, dt));
        P.st.r.setComponent(k, snap ? tr[k] : damp(P.st.r.getComponent(k), tr[k], lam, dt));
      }
      P.root.position.copy(P.st.p); P.root.rotation.set(P.st.r.x, P.st.r.y, P.st.r.z); P.root.scale.copy(P.st.s);
      P.root.visible = Math.max(P.st.s.x, P.st.s.y, P.st.s.z) > 0.002;
      // close-up on the timeline: the rest of the gun clears the frame (outward from the aim point, back, shrinking away)
      const aw = X.away ? X.away.w[P.name] ?? X.away.all : 0;
      if (aw > 0.001){
        partCenter(P, tmp2).sub(tmp3.fromArray(X.away.C)); tmp2.z = 0;
        if (tmp2.lengthSq() < 1e-6) tmp2.set(0, 1, 0);
        P.root.position.addScaledVector(tmp2.normalize(), X.away.push * aw); P.root.position.z -= 1.5 * aw; P.root.scale.multiplyScalar(Math.max(1 - aw, 1e-4));
        if (aw > 0.98) P.root.visible = false;
      }
    }
    // spinning parts turn about their own current center (so they stay in place while their positions settle)
    for (const sp of X.spins || []){
      pv.set(0, 0, 0); for (const n of sp.members) pv.add(partCenter(PARTS[n], tmp2)); pv.divideScalar(sp.members.length);
      qs.setFromEuler(eul2.set(sp.pitch, sp.yaw, 0, 'XYZ'));
      for (const n of sp.members){ const R = PARTS[n].root; R.position.sub(pv).applyQuaternion(qs).add(pv); R.quaternion.premultiply(qs); }
    }
  }
  // center of a part's geometry in root space, from its current transform
  const partCenter = (P, out) => out.fromArray(BOX[P.name].c).multiply(P.root.scale).applyQuaternion(P.root.quaternion).add(P.root.position);
  function placeRoot(ax, ay, s, F, yaw, pitch, roll = 0){
    eul.set(pitch, yaw, 0, 'YXZ'); q.setFromEuler(eul); qr.setFromAxisAngle(XAXIS, roll); q.multiply(qr);
    root.quaternion.copy(q); root.scale.setScalar(s);
    tmp.copy(F).applyQuaternion(q).multiplyScalar(s); root.position.set(ax - tmp.x, ay - tmp.y, -tmp.z);
    root.updateMatrixWorld(true); U.uRootInv.value.copy(root.matrixWorld).invert();
  }
  const pxPerUnit = () => renderer.getDrawingBufferSize(new THREE.Vector2()).y / viewH() * CAM_Z;
  // ponto 3D → tela; null se a projeção degenera (câmera dentro do cano, ponto atrás da câmera)
  const scr = v => { v.project(camera); const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    return Number.isFinite(x) && Number.isFinite(y) && v.z < 1 ? [x, y] : null; };

  let lastMode = null, snapNext = false, heroPrevP = 0, scrubPrev = null;
  function frame(dt, t, mode, tr, rain){
    curMode = mode; rainNow = rain; failMsg = Math.max(0, failMsg - dt);
    if (mode !== lastMode){
      if (lastMode !== null && tr) snapNext = true;
      lastMode = mode; GS.tension = GS.bolt = 0; HOT = null;
    }
    if (mode === 'hero'){ const p = progressOf(SEC.hero); if (heroPrevP < 0.42 && p >= 0.42) fire(false); heroPrevP = p; }
    const tgt = { ...(MODES[mode] || MODES.hero)() };
    applyTr(tr, tgt, mode);
    if (tgt.era !== curEra){ curEra = tgt.era; ACT.on = false; ACT.a = 1; ACT.prev = 1; }

    // trava: na transição a rolagem conduz o movimento. Em vez de saltar para o alvo, o amortecimento acelera aos poucos (lockW),
    // e só o corte sob cobertura total (snapNext) salta.
    const lw = tgt.lock ? (tgt.lockW ?? 1) : 0, sn = snapNext;
    const dd = (a, b, l) => sn ? b : damp(a, b, l + lw * 34, dt);
    for (const k of ['ax', 'ay', 's', 'explode', 'zoomT']) S[k] = dd(S[k], tgt[k], k === 's' && !tgt.vis ? 4 : 6);
    // scroll-driven spins (showcase) follow more closely (yawL)
    S.yaw = dd(S.yaw, tgt.yaw, tgt.yawL ?? 4);
    S.pitch = dd(S.pitch, tgt.pitch, 4);
    S.roll = dd(S.roll, tgt.roll || 0, 6);
    S.F.set(dd(S.F.x, tgt.F[0], 6), dd(S.F.y, tgt.F[1], 6), dd(S.F.z, tgt.F[2], 6));

    // gesto do usuário: inércia e mola de volta à pose do ato
    if (snapNext){ user.yaw = user.pitch = user.vy = user.vp = 0; }
    if (!user.on){ user.vy *= Math.pow(0.03, dt); user.vp *= Math.pow(0.03, dt); user.yaw = damp(user.yaw, 0, 1.4, dt); user.pitch = damp(user.pitch, 0, 1.4, dt);
      GS.tension = damp(GS.tension, 0, 3, dt); }
    user.yaw += user.vy; user.pitch = clamp(user.pitch + user.vp, -0.9, 0.9);
    if (user.on){ user.vy *= 0.5; user.vp *= 0.5; }

    // pointer lean on the part in close-up (damped; back to the scroll spin when the pointer leaves)
    TDP.x = damp(TDP.x, mode === 'teardown' ? TDP.tx : 0, 5, dt); TDP.y = damp(TDP.y, mode === 'teardown' ? TDP.ty : 0, 5, dt);
    applyParts(curEra, dt, S.explode, snapNext, { focus: tgt.focus, spins: tgt.spins, away: tgt.away });
    snapNext = false;

    // action: scroll scrub or clock
    if (GS.reload > 0){ GS.reload = Math.max(0, GS.reload - dt / 1.4); if (GS.reload === 0) GS.shots = 0; }
    if (tgt.scrubA != null){
      ACT.on = true; ACT.fail = false; ACT.prev = scrubPrev ?? tgt.scrubA; ACT.a = tgt.scrubA; poseAct(curEra, ACT.a); scrubPrev = tgt.scrubA;
      ACT.on = false; ACT.a = 1; ACT.prev = 1;
    } else {
      scrubPrev = null;
      if (ACT.on){ ACT.prev = ACT.a; ACT.a = Math.min(ACT.end, ACT.a + dt / ACT.dur); poseAct(curEra, ACT.a); if (ACT.a >= ACT.end){ ACT.on = false; onActEnd(); } }
      else poseAct(curEra, 0);
    }
    if (tgt.zoomT > 0.9 && !autoFired.has(mode) && !reduceMotion && !(tr && tr.c > 0)){ autoFired.add(mode); setTimeout(() => { if (curMode === mode && !user.on && !(trState()?.c > 0)) fire(false); }, 700); } // no recoil under a veil: its center follows the muzzle

    placeRoot(S.ax, S.ay, S.s, S.F, S.yaw + user.yaw, S.pitch + user.pitch, S.roll);

    // weather
    if (curEra === 'mecha' && mode === 'mecha'){
      MATCH.color.copy(RED).lerp(ASH, smooth(0.2, 0.7, rain));
      if (rain < 0.3 && !ACT.on && Math.random() < dt * 5){ tmpV.set(0.37, 0.19, 0); PARTS.serpentine.act.localToWorld(tmpV); root.worldToLocal(tmpV); emit(1, [tmpV.x, tmpV.y, tmpV.z], [rnd(-0.04, 0.04), 0.16, 0], rnd(1.4, 2.4), rnd(0.03, 0.05)); }
    }

    // clarões
    for (const [k, Fx] of Object.entries(FL)){
      Fx.f = Math.max(0, Fx.f - dt * 5);
      const pos = k === 'muzzle' ? ERAS[curEra].muzzle : ERAS[curEra].pan;
      Fx.m.visible = Fx.f > 0.02 && !!pos;
      if (Fx.m.visible){ Fx.m.position.set(pos[0] + (k === 'muzzle' ? Fx.size * 0.7 : 0), pos[1] + (k === 'pan' ? 0.03 : 0), pos[2] + 0.02); Fx.m.scale.setScalar(Fx.size * (0.5 + Fx.f));
        Fx.m.quaternion.copy(root.quaternion).invert(); Fx.m.rotateZ(t * 3); } // always facing the camera, whatever the gun's pose
    }
    updateParticles(dt);
    PU.uScale.value = pxPerUnit() * S.s;
    // hatching density: the timeline close-up keeps the line spacing near constant on screen (sBase: unzoomed scale)
    U.uDensity.value = 20 * (tgt.sBase ? Math.pow(Math.max(S.s / tgt.sBase, 1), 0.85) : 1 + S.zoomT * (ERAS[curEra].zoom - 1) * 0.5);

    // pólvora (com o cursor mexendo os grãos)
    const showHeap = !!tgt.heap; // only in its own act: it would show through the hole of the next veil
    heap.visible = showHeap;
    let pts = { muzzle: null };
    if (showHeap){
      const sec = SEC.polvora, r = stageRect(stageOf(sec)), a = anchor(r.left + r.width / 2, r.top + r.height * 0.62, Math.min(r.width * (isMobile() ? 0.25 : 0.3), r.height * 0.42));
      heap.position.set(a.x, a.y, 0); heap.scale.setScalar(a.s); heap.rotation.y = reduceMotion ? 0 : Math.sin(t * 0.3) * 0.2;
      let ptr = null;
      if (PTR.moved){
        const h = viewH(), w = h * camera.aspect, wx = (PTR.x / innerWidth - 0.5) * w, wy = -(PTR.y / innerHeight - 0.5) * h;
        ptr = { x: (wx - a.x) / a.s, y: (wy - a.y) / a.s, vx: pxToLocalH(PTR.vx, a.s), vy: pxToLocalH(-PTR.vy, a.s) };
        if (Math.abs(ptr.x) < 2 && ptr.y > -0.3 && ptr.y < 1.3 && (PTR.vx || PTR.vy)) usedHint.add('polvora');
      }
      PTR.vx *= 0.5; PTR.vy *= 0.5;
      const p = progressOf(sec); updateHeap(p, dt, ptr);
      HU.uScale.value = pxPerUnit() * a.s;
      heap.updateMatrixWorld(true);
      pts.heap = scr(tmpV.set(0, 0.35, 0).applyMatrix4(heap.matrixWorld));
      updateHeapLabels(1 - smooth(0.28, 0.4, p), smooth(0.62, 0.7, p) * (1 - smooth(0.8, 0.86, p)));
    } else {
      const hideLbl = tr && tr.c > 0.02 && tr.u < 0.98;
      updateLabels(hideLbl ? null : tgt.labels, tgt.lblA ?? 0, tgt.dark);
    }
    updateMarks(mode === 'teardown' && !(tr && tr.t > T_C1 && tr.t < T_C2) ? tgt.marks : null);
    updateHint(mode, tgt, tr);
    updateClock(tgt.clock);

    // on the timeline the barrel moves on its own (close-up, clearing the frame): its real tip is the muzzle there,
    // and while it is shrunk out of the way there is no muzzle to follow
    const B = PARTS.barrel;
    pts.muzzle = mode !== 'teardown' ? scr(tmpV.set(...ERAS[curEra].muzzle).applyMatrix4(root.matrixWorld))
      : B.root.scale.x > 0.5 * B.st.s.x ? scr(B.act.localToWorld(tmpV.set(0.5, 0, 0))) : null;
    if (curEra === 'revolver') pts.drum = scr(PARTS.drum.root.getWorldPosition(tmpV));

    OUT.uniforms.uPx.value = 1.5 * renderer.getPixelRatio() * (1 + S.zoomT * 0.4);
    // tela toda coberta pelo véu da transição: o 3D não aparece, não precisa ser desenhado
    const covered = tr && tr.t > T_C1 + 0.002 && tr.t < T_C2 - 0.002;
    if (!covered) renderer.render(scene, camera);
    return pts;
  }
  const pxToLocalH = (px, s) => px * viewH() / innerHeight / s;

  /* ---------- prancha: gravuras renderizadas do próprio modelo ---------- */
  function capturePlates(){
    const imgs = $$('#plates img'); if (!imgs.length) return;
    const W = 720, H = 360, saved = Object.values(PARTS).map(P => [P.st.p.clone(), P.st.r.clone(), P.st.s.clone()]);
    const dpr = renderer.getPixelRatio(), aspect = camera.aspect, vis = { heap: heap.visible, pts: points.visible };
    heap.visible = false; points.visible = false; FL.muzzle.m.visible = FL.pan.m.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    OUT.uniforms.uRes.value.set(W, H); OUT.uniforms.uPx.value = 1.3; U.uDensity.value = 20;
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d');
    const actOn = ACT.on; ACT.on = false;
    PLATES.forEach(([era], i) => {
      const E = ERAS[era];
      applyParts(era, 0, 0, true); poseAct(era, 0);
      if (era === 'ferrolho'){ PARTS.case.root.visible = false; }
      const s = 0.86 * viewH() * camera.aspect / E.L;
      placeRoot(0, 0, s, new THREE.Vector3(...E.center), -0.12, 0.08);
      renderer.render(scene, camera);
      g2.fillStyle = '#EFE6D2'; g2.fillRect(0, 0, W, H); g2.drawImage(renderer.domElement, 0, 0, W, H);
      imgs[i].src = c2.toDataURL('image/jpeg', 0.9);
    });
    ACT.on = actOn;
    Object.values(PARTS).forEach((P, i) => { P.st.p.copy(saved[i][0]); P.st.r.copy(saved[i][1]); P.st.s.copy(saved[i][2]); });
    heap.visible = vis.heap; points.visible = vis.pts;
    renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = aspect; camera.updateProjectionMatrix();
    OUT.uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
  }
  setTimeout(() => (window.requestIdleCallback || setTimeout)(capturePlates), 1800);

  function onResize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    OUT.uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    LBL.forEach(L => L.w = 0);
  }
  addEventListener('resize', onResize); onResize();
  return { frame, dbg: { ACT, FL, S, GS, PARTS, curMode: () => curMode, curEra: () => curEra } };
}
