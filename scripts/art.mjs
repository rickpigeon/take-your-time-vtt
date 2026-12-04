/**
 * Utilitários de desenho compartilhados pelos efeitos (sem Foundry).
 */

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 3);
export const easeInOut = t => { const x = clamp(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

/** Gerador pseudoaleatório com semente: todos os jogadores veem o mesmo cenário. */
export function makeRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = () => next();
  r.range = (lo, hi) => lo + (hi - lo) * next();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next());
  r.pick = arr => arr[Math.floor(next() * arr.length)];
  r.chance = p => next() < p;
  r.fork = () => makeRng(Math.floor(next() * 4294967296));
  return r;
}

/** Ruído suave 1D (valor interpolado), útil para tremulação de fogo e luz. */
export function makeNoise(seed = 7) {
  const rng = makeRng(seed);
  const table = Array.from({ length: 256 }, () => rng());
  return x => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[i & 255];
    const b = table[(i + 1) & 255];
    return lerp(a, b, f * f * (3 - 2 * f));
  };
}

export function hexToRgb(hex) {
  const s = String(hex).replace("#", "");
  const full = s.length === 3 ? [...s].map(c => c + c).join("") : s.slice(0, 6);
  const n = parseInt(full, 16);
  if ( !Number.isFinite(n) ) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function mix(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const c = a.map((v, i) => Math.round(lerp(v, b[i], clamp(t))));
  return `#${c.map(v => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Interpola uma lista de paradas [{t, c}] (t de 0 a 1, cores em hex). */
export function gradientAt(stops, t) {
  if ( t <= stops[0].t ) return stops[0].c;
  for ( let i = 1; i < stops.length; i++ ) {
    if ( t <= stops[i].t ) {
      const a = stops[i - 1];
      const b = stops[i];
      return mix(a.c, b.c, (t - a.t) / (b.t - a.t || 1));
    }
  }
  return stops[stops.length - 1].c;
}

/** SVG como data-URI para usar em background-image / mask-image. */
export function svgUrl(markup) {
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}")`;
}

/** Caminho fechado e irregular em volta de (cx, cy): ilhas, manchas, nuvens. */
export function blobPath(rng, cx, cy, r, { points = 18, rough = 0.35, sx = 1, sy = 1 } = {}) {
  const pts = [];
  const phase = rng() * TAU;
  const waves = [rng.range(0.6, 1.2), rng.range(0.2, 0.5), rng.range(0.1, 0.25)];
  for ( let i = 0; i < points; i++ ) {
    const a = (i / points) * TAU;
    const k = 1
      + rough * (waves[0] * Math.sin(a * 2 + phase) * 0.5 + waves[1] * Math.sin(a * 5 + phase * 2) + waves[2] * Math.sin(a * 9 + phase * 3))
      + rough * 0.25 * (rng() - 0.5);
    pts.push([cx + Math.cos(a) * r * k * sx, cy + Math.sin(a) * r * k * sy]);
  }
  return closedCurve(pts);
}

/** Curva suave (Catmull-Rom → Bézier) passando por todos os pontos, fechada. */
export function closedCurve(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for ( let i = 0; i < n; i++ ) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Curva suave aberta passando pelos pontos. */
export function openCurve(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for ( let i = 0; i < n - 1; i++ ) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Silhueta de morros/serra (de x0 a x1, base em yBase). */
export function ridgePath(rng, { x0 = 0, x1 = 1600, yBase = 900, yMid = 600, amp = 80, steps = 14, sharp = false } = {}) {
  const pts = [];
  for ( let i = 0; i <= steps; i++ ) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = yMid + (rng() - 0.5) * 2 * amp + (sharp && i % 2 ? -amp * 0.6 : 0);
    pts.push([x, y]);
  }
  let d = sharp ? `M${pts[0][0]} ${pts[0][1]}${pts.slice(1).map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("")}` : openCurve(pts);
  d += `L${x1} ${yBase}L${x0} ${yBase}Z`;
  return d;
}

/** Fileira de pinheiros (triângulos empilhados) como um único path. */
export function pinesPath(rng, { x0 = -20, x1 = 1620, yBase = 700, hMin = 60, hMax = 160, gap = 22 } = {}) {
  let d = "";
  for ( let x = x0; x < x1; x += gap * rng.range(0.6, 1.4) ) {
    const h = rng.range(hMin, hMax);
    const w = h * rng.range(0.32, 0.42);
    const y = yBase + rng.range(-8, 8);
    const tiers = 3;
    for ( let k = 0; k < tiers; k++ ) {
      const top = y - h + (k * h) / (tiers + 0.6);
      const bot = y - (h * (tiers - k - 1)) / (tiers + 1.6);
      const ww = w * (0.55 + (k * 0.45) / (tiers - 1));
      d += `M${(x).toFixed(1)} ${top.toFixed(1)}L${(x + ww / 2).toFixed(1)} ${bot.toFixed(1)}L${(x - ww / 2).toFixed(1)} ${bot.toFixed(1)}Z`;
    }
    d += `M${(x - w * 0.06).toFixed(1)} ${(y - 6).toFixed(1)}h${(w * 0.12).toFixed(1)}v12h${(-w * 0.12).toFixed(1)}Z`;
  }
  return d;
}

/** Estrelas num canvas (fundo estático). */
export function drawStars(g, w, h, rng, { count = 220, maxR = 1.4, yMax = 1, color = "#ffffff" } = {}) {
  const [r, gg, b] = hexToRgb(color);
  for ( let i = 0; i < count; i++ ) {
    const x = rng() * w;
    const y = Math.pow(rng(), 1.3) * h * yMax;
    const rad = rng() < 0.92 ? rng.range(0.3, maxR * 0.7) : rng.range(maxR * 0.7, maxR * 1.5);
    g.fillStyle = `rgba(${r},${gg},${b},${rng.range(0.35, 1).toFixed(2)})`;
    g.beginPath();
    g.arc(x, y, rad, 0, TAU);
    g.fill();
  }
}

/** Escapa texto para dentro de markup SVG feito pelo módulo. */
export function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
}

let idSerial = 0;

/** Id único para defs de SVG (gradientes, máscaras), mesmo com duas telas abertas. */
export function uid(prefix = "tyt") {
  idSerial += 1;
  return `${prefix}${idSerial}x${Date.now().toString(36)}`;
}
