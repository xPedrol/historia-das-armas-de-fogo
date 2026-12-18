// Continuity sweep: paste into the console of the page opened with ?debug
// ((0, eval)(await (await fetch('/varredura.js')).text())).
// Scrolls the page frame by frame (one dt = 1/60 step per position) and lists visible jumps:
// the muzzle moving more than LIMIT px in a frame, the scale changing more than 15%, a turn larger than 0.3 rad.
// Jumps under full cover of the veil (T_C1 < t < T_C2) and in the bore dive (the veil is born at that point) are ignored.
// Also reports NaN/Infinity attributes in the SVG veils.
// Usage: await varrer(12) (down, 12 px per frame ≈ 720 px/s) · await varrer(-24) (up, fast)
//        await atravessar(12) · await atravessar(-12) (the rules of the crossing veil, below)
//        await medir() (frame time per transition)
const T_C1 = 0.75 / 1.9, T_C2 = 1 - T_C1; // mirrors TR in src/app.js (lead 0.45 and cover 0.3 screens)
const LINEAR = new Set(['pagina', 'linha', 'reticula', 'queimada', 'tambor']); // edges measured as positions, not radii
const CANVAS = new Set(['reticula', 'queimada']); // veils drawn on #fxc
const yieldFrame = () => new Promise(r => setTimeout(r, 0));
const badAttrs = bad => { for (const el of document.querySelectorAll('#fx *')) for (const a of el.getAttributeNames()) if (/NaN|Infinity/.test(el.getAttribute(a))) bad.add(`${el.id || el.tagName} ${a}`); };

window.varrer = async (dy = 12, LIMIT = 60) => {
  const W = innerWidth, H = innerHeight, max = document.documentElement.scrollHeight - H, out = [], bad = new Set();
  const from = dy > 0 ? 0 : max, to = dy > 0 ? max : 0;
  scrollTo(0, from); __dbg.step(90, 1 / 60);
  let prev = null, n = 0;
  for (let y = from; dy > 0 ? y <= to : y >= to; y += dy){
    scrollTo(0, y); __dbg.step(1, 1 / 60);
    badAttrs(bad);
    // no muzzle on screen (behind the camera, or the barrel shrunk away on the timeline): NaN, so this frame and the
    // next one are not compared
    const g = __dbg.g, tr = __dbg.tr(), fx = __dbg.fx(), m = __dbg.pts()?.muzzle || [NaN, NaN];
    const f = { mode: g.curMode(), mx: m[0], my: m[1], s: g.S.s, yaw: g.S.yaw };
    if (prev && prev.mode === f.mode && !prev.paused){
      const onScreen = m[0] > 0 && m[0] < W && m[1] > 0 && m[1] < H, jump = Math.hypot(m[0] - prev.mx, m[1] - prev.my);
      const covered = (fx && fx.t > T_C1 && fx.t < T_C2) || (tr && tr.k === 'cano' && f.mode === tr.a && tr.c > 0);
      const sc = f.s / prev.s, turn = f.yaw - prev.yaw;
      if (onScreen && !covered && (jump > LIMIT || Math.abs(Math.log(sc)) > 0.15 || Math.abs(turn) > 0.3))
        out.push(`${y} ${f.mode} ${tr ? `${tr.k} t${tr.t.toFixed(3)}` : ''}: salto ${Math.round(jump)}px, escala x${sc.toFixed(2)}, giro ${turn.toFixed(2)}`);
    }
    prev = f;
    if (++n % 100 === 0){ await yieldFrame(); prev.paused = true; } // let the browser breathe; the next frame does not count
  }
  return { saltos: out, invalidos: [...bad] };
};

// Visible state of the veils, to tell real motion from attribute churn: SVG elements count only while their box
// intersects the screen; the canvas veils are read back as a 96×60 thumbnail.
const thumb = Object.assign(document.createElement('canvas'), { width: 96, height: 60 }), tctx = thumb.getContext('2d', { willReadFrequently: true });
function visibleState(){
  const W = innerWidth, H = innerHeight, svg = [];
  for (const el of document.querySelectorAll('#fx *')){
    if (getComputedStyle(el).display === 'none' || el.closest('[style*="display: none"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H || r.width * r.height === 0 && r.width + r.height === 0) continue;
    svg.push(el.getAttributeNames().map(a => el.getAttribute(a)).join());
  }
  const c = document.getElementById('fxc'); let px = null;
  if (c && c.style.display === 'block'){ tctx.clearRect(0, 0, 96, 60); tctx.drawImage(c, 0, 0, 96, 60); px = tctx.getImageData(0, 0, 96, 60).data; }
  return { svg: svg.join('|'), px };
}
// largest change of any thumbnail channel (the drawing is deterministic, so a static veil gives exactly 0)
const pxDiff = (a, b) => { if (!a || !b) return a || b ? Infinity : 0; let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };
const minAlpha = px => { let m = 255; for (let i = 3; i < px.length; i += 4) m = Math.min(m, px[i]); return m; };

// Rules of the crossing veil, for each transition:
// (a) the edges (rOut, rIn) never move back in the scroll direction;
// (b) continuous speed: the step (log ratio for radial edges, difference for linear ones) changes at most 50% between
//     steps while the edge is on screen;
// (c) the center moves at most 40 px per step while an edge is on screen;
// (d) on the section swap frame there is no hole (rIn = 0) and the edge covers the screen (rOut * fmin >= cov); the
//     canvas veils are also read back: every pixel of the thumbnail must be opaque;
// (e) no stretch longer than 0.1 screen in which nothing visible moves (SVG on screen or canvas pixels).
window.atravessar = async (dy = 12) => {
  const H = innerHeight, max = document.documentElement.scrollHeight - H, falhas = [], bad = new Set(), seen = new Set();
  const from = dy > 0 ? 0 : max, to = dy > 0 ? max : 0, dir = Math.sign(dy);
  scrollTo(0, from); __dbg.step(90, 1 / 60);
  let prev = null, still = 0, visPrev = null, modePrev = __dbg.g.curMode(), n = 0;
  const onScreen = (r, d) => r > 0 && r * d.fmin < d.cov;
  for (let y = from; dy > 0 ? y <= to : y >= to; y += dy){
    scrollTo(0, y); __dbg.step(1, 1 / 60);
    badAttrs(bad);
    const d = __dbg.fx(), mode = __dbg.g.curMode(), where = d ? `${y} ${d.k} t${d.t.toFixed(3)}` : `${y}`;
    if (d){
      seen.add(d.k);
      const vis = visibleState();
      if (mode !== modePrev){
        if (d.rIn > 0 || d.rOut * d.fmin < d.cov - 0.5) falhas.push(`${where}: (d) troca de seção sem cobertura total (rOut ${d.rOut.toFixed(0)}, rIn ${d.rIn.toFixed(0)}, cov ${d.cov.toFixed(0)})`);
        if (CANVAS.has(d.k) && (!vis.px || minAlpha(vis.px) < 250)) falhas.push(`${where}: (d) canvas não cobre a tela na troca (alfa mínimo ${vis.px ? minAlpha(vis.px) : 0})`);
      }
      if (prev && prev.k === d.k){
        for (const r of ['rOut', 'rIn']){
          if ((d[r] - prev[r]) * dir < -0.01) falhas.push(`${where}: (a) ${r} recuou ${prev[r].toFixed(1)} → ${d[r].toFixed(1)}`);
          if (onScreen(d[r], d) && onScreen(prev[r], prev) && prev.step?.[r] != null){
            const p = LINEAR.has(d.k) ? d[r] - prev[r] : Math.log(d[r] / prev[r]), pp = prev.step[r];
            if (Math.abs(pp) > 1e-6 && Math.abs(p - pp) / Math.abs(pp) > 0.5) falhas.push(`${where}: (b) passo de ${r} mudou ${pp.toFixed(4)} → ${p.toFixed(4)}`);
          }
        }
        const edge = onScreen(d.rOut, d) || onScreen(d.rIn, d), moved = Math.hypot(d.cx - prev.cx, d.cy - prev.cy);
        if (edge && moved > 40 && d.k !== 'queimada' && d.k !== 'reticula') falhas.push(`${where}: (c) centro andou ${moved.toFixed(0)} px`);
        d.step = {};
        // a step that starts off screen may have crossed a clamp (a linear edge stops at full cover): it is partial, not a reference
        for (const r of ['rOut', 'rIn']) if (prev[r] > 0 && d[r] > 0 && onScreen(prev[r], prev)) d.step[r] = LINEAR.has(d.k) ? d[r] - prev[r] : Math.log(d[r] / prev[r]);
      }
      const moving = !visPrev || vis.svg !== visPrev.svg || pxDiff(vis.px, visPrev.px) > 2;
      still = !moving && d.t > 0.002 && d.t < 0.998 ? still + Math.abs(dy) : 0;
      if (still > 0.1 * H){ falhas.push(`${where}: (e) nada visível se move há ${still} px`); still = 0; }
      visPrev = vis;
    } else { still = 0; visPrev = null; }
    prev = d; modePrev = mode;
    if (++n % 100 === 0) await yieldFrame();
  }
  return { transicoes: [...seen], falhas, invalidos: [...bad] };
};

// Frame time per transition: walks the page in steps of 0.02 screen and times __dbg.step(1).
window.medir = async () => {
  const H = innerHeight, max = document.documentElement.scrollHeight - H, by = {};
  scrollTo(0, 0); __dbg.step(30, 1 / 60);
  let n = 0;
  for (let y = 0; y <= max; y += 0.02 * H){
    scrollTo(0, y); const t0 = performance.now(); __dbg.step(1, 1 / 60); const ms = performance.now() - t0;
    const d = __dbg.fx(), k = d ? d.k : __dbg.g.curMode();
    (by[k] ||= []).push(ms);
    if (++n % 50 === 0) await yieldFrame();
  }
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { media: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), pico: +Math.max(...v).toFixed(2), n: v.length }]));
};
