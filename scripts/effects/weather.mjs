/**
 * Partículas de clima reutilizadas por vários efeitos: chuva, neve, areia, brasas e raios.
 * Tudo desenha num canvas 2D em px de CSS.
 */
import { TAU, clamp, makeNoise } from "../art.mjs";

export function makeRain(rng, count = 500) {
  const drops = Array.from({ length: count }, () => ({ x: rng(), y: rng(), z: rng.range(0.35, 1), l: rng.range(0.6, 1.2) }));
  return {
    draw(g, w, h, dt, { intensity = 1, wind = 0.25, color = "#bcd3e6", alpha = 0.5 } = {}) {
      const k = dt / 1000;
      const n = Math.floor(drops.length * clamp(intensity, 0, 1.6) / 1.6);
      g.strokeStyle = color;
      g.lineCap = "round";
      for ( let i = 0; i < n; i++ ) {
        const d = drops[i];
        d.y += k * (1.6 + d.z * 1.4);
        d.x += k * wind * (1.6 + d.z * 1.4);
        if ( d.y > 1.05 ) {
          d.y -= 1.1;
          d.x = rng() * 1.2 - 0.1;
        }
        if ( d.x > 1.05 ) d.x -= 1.15;
        const len = h * 0.045 * d.l * d.z;
        g.globalAlpha = alpha * d.z;
        g.lineWidth = 0.6 + d.z * 0.9;
        g.beginPath();
        g.moveTo(d.x * w, d.y * h);
        g.lineTo(d.x * w - wind * len, d.y * h - len);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  };
}

export function makeSnow(rng, count = 400) {
  const flakes = Array.from({ length: count }, () => ({ x: rng(), y: rng(), z: rng.range(0.3, 1), ph: rng() * TAU }));
  return {
    draw(g, w, h, dt, { intensity = 1, wind = 0.1, color = "#ffffff", t = 0 } = {}) {
      const k = dt / 1000;
      const n = Math.floor(flakes.length * clamp(intensity, 0, 1.6) / 1.6);
      g.fillStyle = color;
      for ( let i = 0; i < n; i++ ) {
        const f = flakes[i];
        f.y += k * (0.05 + f.z * 0.12) * (1 + wind * 2);
        f.x += k * (wind * f.z * 0.9 + Math.sin(t / 900 + f.ph) * 0.02);
        if ( f.y > 1.03 ) {
          f.y -= 1.06;
          f.x = rng();
        }
        if ( f.x > 1.03 ) f.x -= 1.06;
        if ( f.x < -0.03 ) f.x += 1.06;
        g.globalAlpha = 0.35 + f.z * 0.6;
        g.beginPath();
        g.arc(f.x * w, f.y * h, 0.6 + f.z * f.z * Math.max(1.5, h * 0.004), 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  };
}

/** Areia/poeira soprada de lado. */
export function makeSand(rng, count = 600) {
  const grains = Array.from({ length: count }, () => ({ x: rng(), y: rng(), z: rng.range(0.2, 1), ph: rng() * TAU }));
  return {
    draw(g, w, h, dt, { intensity = 1, color = "#e9c38a", t = 0 } = {}) {
      const k = dt / 1000;
      const n = Math.floor(grains.length * clamp(intensity, 0, 1.6) / 1.6);
      g.strokeStyle = color;
      for ( let i = 0; i < n; i++ ) {
        const s = grains[i];
        s.x += k * (0.5 + s.z * 1.2);
        s.y += k * Math.sin(t / 500 + s.ph) * 0.03;
        if ( s.x > 1.05 ) {
          s.x -= 1.1;
          s.y = rng();
        }
        g.globalAlpha = 0.15 + s.z * 0.45;
        g.lineWidth = 0.6 + s.z * 1.2;
        g.beginPath();
        g.moveTo(s.x * w, s.y * h);
        g.lineTo(s.x * w - (8 + s.z * 30), s.y * h);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  };
}

/**
 * Fogo de partículas (somar luz). `fire.draw(g, cx, cy, size, dt, t)` desenha chamas,
 * fagulhas e um pouco de fumaça a partir da base (cx, cy).
 */
export function makeFire(rng, { colors = ["#fff6c2", "#ffc94a", "#ff7b1c", "#c82a0a"], smoke = true } = {}) {
  const flames = Array.from({ length: 150 }, () => newFlame(rng, true));
  const sparks = Array.from({ length: 40 }, () => newSpark(rng, true));
  const puffs = smoke ? Array.from({ length: 22 }, () => newPuff(rng, true)) : [];
  const noise = makeNoise(rng.int(1, 9999));
  return {
    noise,
    draw(g, cx, cy, size, dt, t, level = 1) {
      const k = dt / 1000;
      const sway = (noise(t / 700) - 0.5) * 0.35;
      /* fumaça (normal) */
      for ( const p of puffs ) {
        p.life += k / p.span;
        if ( p.life >= 1 ) Object.assign(p, newPuff(rng, false));
        const y = cy - size * (0.9 + p.life * 2.6);
        const x = cx + size * (p.dx * p.life + sway * p.life * 1.5);
        const r = size * (0.18 + p.life * 0.55);
        const a = 0.07 * Math.sin(Math.PI * p.life) * level;
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(60,55,50,${a})`);
        grad.addColorStop(1, "rgba(60,55,50,0)");
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
      g.globalCompositeOperation = "lighter";
      for ( const f of flames ) {
        f.life += k / f.span;
        if ( f.life >= 1 ) Object.assign(f, newFlame(rng, false));
        const L = f.life;
        const y = cy - size * L * f.rise;
        const x = cx + size * (f.dx * (1 - L * 0.7) + sway * L * L);
        const r = size * f.r * (1 - L * 0.75);
        const ci = Math.min(colors.length - 1, Math.floor(L * colors.length));
        const a = (L < 0.15 ? L / 0.15 : 1 - (L - 0.15) / 0.85) * 0.55 * level;
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, hexA(colors[ci], a));
        grad.addColorStop(1, hexA(colors[ci], 0));
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
      for ( const s of sparks ) {
        s.life += k / s.span;
        if ( s.life >= 1 ) Object.assign(s, newSpark(rng, false));
        const y = cy - size * (0.2 + s.life * s.rise);
        const x = cx + size * (s.dx + Math.sin(t / 300 + s.ph) * 0.08 * s.life + sway * s.life * 2);
        g.fillStyle = hexA(colors[1], (1 - s.life) * level);
        g.beginPath();
        g.arc(x, y, Math.max(0.6, size * 0.012), 0, TAU);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
    }
  };
}

function newFlame(rng, initial) {
  return { life: initial ? rng() : 0, span: rng.range(0.55, 1.1), dx: rng.range(-0.28, 0.28), r: rng.range(0.16, 0.34), rise: rng.range(0.9, 1.5) };
}

function newSpark(rng, initial) {
  return { life: initial ? rng() : 0, span: rng.range(1.2, 2.6), dx: rng.range(-0.2, 0.2), rise: rng.range(1.6, 3.6), ph: rng() * TAU };
}

function newPuff(rng, initial) {
  return { life: initial ? rng() : 0, span: rng.range(2.5, 4.5), dx: rng.range(-0.3, 0.3) };
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a)})`;
}

/** Raio ramificado de (x, y0) até y1. */
export function drawBolt(g, rng, x, y0, y1, { width = 3, color = "#e8f2ff", glow = "#8fb8ff", alpha = 1 } = {}) {
  const segs = [];
  const walk = (sx, sy, ey, w, depth) => {
    let px = sx;
    let py = sy;
    const steps = Math.max(4, Math.round((ey - sy) / 18));
    for ( let i = 0; i < steps; i++ ) {
      const nx = px + rng.range(-1, 1) * 22 * (depth ? 0.8 : 1);
      const ny = py + (ey - sy) / steps;
      segs.push([px, py, nx, ny, w]);
      if ( depth < 2 && rng() < 0.12 ) walk(nx, ny, ny + (ey - ny) * rng.range(0.2, 0.5), w * 0.5, depth + 1);
      px = nx;
      py = ny;
    }
  };
  walk(x, y0, y1, width, 0);
  g.save();
  g.lineCap = "round";
  g.globalAlpha = alpha;
  g.shadowColor = glow;
  g.shadowBlur = 18;
  g.strokeStyle = color;
  for ( const [a, b, c, d, w] of segs ) {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(c, d);
    g.stroke();
  }
  g.restore();
}
