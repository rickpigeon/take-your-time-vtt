/**
 * Passagem do tempo: o céu corre de dia para noite (e de volta) sobre uma paisagem, com sol e lua
 * cruzando o céu e um contador de dias opcional.
 */
import { TAU, clamp, drawStars, easeInOut, hexToRgb, lerp, makeRng, mix, pinesPath, ridgePath } from "../art.mjs";

const LANDS = { campos: "Campos com casa", montanhas: "Montanhas", cidade: "Cidade", mar: "Mar e ilhas" };
const STARTS = { manha: "Amanhecer", meiodia: "Meio-dia", tarde: "Fim de tarde", noite: "Noite" };
const START_TAU = { manha: 0.24, meiodia: 0.5, tarde: 0.68, noite: 0.95 };

/* céu: [tau, topo, horizonte] */
const SKY = [
  [0.0, "#02040c", "#0c1530"], [0.18, "#050a1e", "#1c2244"], [0.235, "#22305e", "#e08a6a"],
  [0.28, "#4a78bc", "#f6d2a2"], [0.36, "#3a78c8", "#a8d4f0"], [0.64, "#3a78c8", "#a8d4f0"],
  [0.715, "#4a4c96", "#f6a86a"], [0.76, "#241c4c", "#ff6a3a"], [0.8, "#0c1030", "#3a2448"],
  [0.86, "#02040c", "#0c1530"], [1.0, "#02040c", "#0c1530"]
];

function skyAt(tau) {
  for ( let i = 1; i < SKY.length; i++ ) {
    if ( tau <= SKY[i][0] ) {
      const [t0, a0, b0] = SKY[i - 1];
      const [t1, a1, b1] = SKY[i];
      const k = (tau - t0) / (t1 - t0 || 1);
      return [mix(a0, a1, k), mix(b0, b1, k)];
    }
  }
  return [SKY[0][1], SKY[0][2]];
}

/** 0 de dia, 1 de noite fechada. */
function nightOf(tau) {
  const d = Math.min(Math.abs(tau - 0.5), 1 - Math.abs(tau - 0.5));
  return clamp((d - 0.24) / 0.08);
}

export default {
  id: "ciclo",
  label: "Passagem do tempo",
  group: "Descanso e tempo",
  icon: "fa-solid fa-sun",
  hint: "Dias e noites correm sobre a paisagem, com sol, lua e estrelas. Pode contar os dias que passaram.",
  caption: "cinema",
  timing: { enter: 1200, exit: 1200 },
  defaults: { duracao: 10, titulo: "", subtitulo: "", posicao: "topo" },
  fields: [
    { key: "paisagem", type: "select", label: "Paisagem", choices: LANDS, default: "campos" },
    { key: "ciclos", type: "number", label: "Dias que passam", min: 0.25, max: 7, step: 0.25, default: 2 },
    { key: "inicio", type: "select", label: "Começa no", choices: STARTS, default: "manha" },
    { key: "contador", type: "boolean", label: "Contador de dias", default: true },
    { key: "rotulo", type: "text", label: "Palavra do contador", max: 20, default: "Dia" },
    { key: "primeiroDia", type: "number", label: "Primeiro número do contador", min: 0, max: 999, step: 1, default: 1 }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0xc1c1);
    const sky = ctx.canvas("cy-sky", ctx.root, { res: 0.6 });
    const stars = ctx.canvas("cy-stars", ctx.root, { maxDpr: 1 });
    const rs = rng.fork();
    stars.onResize = c => drawStars(c.g, c.w, c.h, rs.fork(), { count: 380, yMax: 0.7 });
    stars.onResize(stars);
    const bodies = ctx.canvas("cy-bodies", ctx.root, { res: 0.8 });
    const land = ctx.canvas("cy-land", ctx.root, { res: 1 });

    /* camadas da paisagem em coordenadas 1600 x 900 */
    const layers = [];
    const lights = [];
    const P = d => new Path2D(d);
    if ( o.paisagem === "montanhas" ) {
      layers.push({ p: P(ridgePath(rng, { yMid: 470, amp: 120, steps: 9, sharp: true })), day: "#7b8fb3", night: "#141c33", haze: 0.5 });
      layers.push({ p: P(ridgePath(rng, { yMid: 590, amp: 80, steps: 8, sharp: true })), day: "#4d6487", night: "#0c1224", haze: 0.3 });
      layers.push({ p: P(pinesPath(rng, { yBase: 770, hMin: 70, hMax: 150, gap: 26 })), day: "#23402f", night: "#050a0c", haze: 0 });
      layers.push({ p: P("M-20 760H1620V920H-20Z"), day: "#2a4a30", night: "#05080a", haze: 0 });
    }
    else if ( o.paisagem === "cidade" ) {
      layers.push({ p: P(ridgePath(rng, { yMid: 620, amp: 40, steps: 6 })), day: "#8aa0c0", night: "#141a30", haze: 0.5 });
      let d = "";
      let x = -20;
      while ( x < 1620 ) {
        const bw = rng.range(50, 120);
        const bh = rng.range(120, 330);
        const top = 760 - bh;
        d += `M${x} 920V${top}H${x + bw}V920Z`;
        if ( rng() < 0.25 ) d += `M${x + bw / 2 - 4} ${top}V${top - rng.range(20, 60)}h8V${top}Z`;
        for ( let wy = top + 18; wy < 740; wy += 26 ) {
          for ( let wx = x + 10; wx < x + bw - 12; wx += 18 ) if ( rng() < 0.4 ) lights.push([wx, wy, 7, 10, rng()]);
        }
        x += bw + rng.range(2, 14);
      }
      layers.push({ p: P(d), day: "#3a4660", night: "#070a14", haze: 0 });
    }
    else if ( o.paisagem === "mar" ) {
      layers.push({ p: P(`M200 640 Q300 560 420 640Z M1100 640 Q1180 590 1300 640 Q1340 620 1380 640Z`), day: "#5a7aa0", night: "#0e1628", haze: 0.4 });
      layers.push({ p: P("M-20 640H1620V920H-20Z"), day: "#2f6f9a", night: "#060c1c", haze: 0, sea: true });
    }
    else {
      layers.push({ p: P(ridgePath(rng, { yMid: 600, amp: 50, steps: 8 })), day: "#86a86a", night: "#121c24", haze: 0.45 });
      layers.push({ p: P(ridgePath(rng, { yMid: 690, amp: 40, steps: 6 })), day: "#5c8a48", night: "#0a1214", haze: 0.2 });
      const hx = rng.range(980, 1180);
      const hy = 700;
      layers.push({ p: P(`M${hx} ${hy}V${hy - 50}L${hx + 45} ${hy - 90}L${hx + 90} ${hy - 50}V${hy}Z M${hx + 60} ${hy - 76}V${hy - 104}h12V${hy - 66}Z`), day: "#4a2e1e", night: "#06070a", haze: 0 });
      lights.push([hx + 18, hy - 38, 14, 16, 0.2], [hx + 56, hy - 38, 14, 16, 0.7]);
      layers.push({ p: P(pinesPath(rng, { x0: 1300, x1: 1620, yBase: 760, hMin: 60, hMax: 120, gap: 30 })), day: "#2c4a2a", night: "#04070a", haze: 0 });
      layers.push({ p: P(ridgePath(rng, { yMid: 790, amp: 30, steps: 5 })), day: "#3e6a34", night: "#05090a", haze: 0 });
    }
    const clouds = Array.from({ length: 6 }, () => ({ x: rng(), y: rng.range(0.08, 0.4), s: rng.range(0.6, 1.3), v: rng.range(0.004, 0.012) }));

    let count = null;
    if ( o.contador ) {
      const box = ctx.div("cy-count");
      count = ctx.text("cy-count-num", "", box);
    }

    const start = START_TAU[o.inicio] ?? 0.24;
    const { hold, infinite } = ctx.timing;
    let holdStart = null;
    let endTau = start;
    ctx.onPhase(phase => {
      if ( phase === "hold" ) holdStart = performance.now();
    });

    ctx.frame(({ now, dt, phase }) => {
      let tau;
      if ( holdStart === null ) tau = start;
      else if ( phase === "out" ) tau = endTau;
      else {
        const el = now - holdStart;
        const span = infinite || !Number.isFinite(hold) ? 10000 / o.ciclos : Math.max(1, hold * 0.96);
        const k = infinite ? el / span : easeInOut(clamp(el / span));
        tau = start + o.ciclos * k;
        endTau = tau;
      }
      const days = Math.floor(tau - 0.24 + 1) - Math.floor(start - 0.24 + 1);
      const ft = ((tau % 1) + 1) % 1;
      if ( count ) {
        const label = `${o.rotulo} ${Math.round(o.primeiroDia + days)}`.trim();
        if ( count.textContent !== label ) {
          count.textContent = label;
          count.animate([{ opacity: 0.2, transform: "translateY(-0.6em)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" });
        }
      }
      const night = nightOf(ft);
      drawSky(sky, ft);
      stars.el.style.opacity = String(night);
      drawBodies(bodies, ft, night, clouds, dt);
      drawLand(land, layers, lights, ft, night);
    });

    const veil = ctx.div("cy-veil");
    const { enter, exit } = ctx.timing;
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter, easing: "ease-out" });
    ctx.onPhase(phase => {
      if ( phase === "out" ) ctx.tween(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: exit * 0.8, easing: "ease-in" });
    });
  }
};

function drawSky(c, tau) {
  const { g, w, h } = c;
  const [top, hor] = skyAt(tau);
  const grad = g.createLinearGradient(0, 0, 0, h * 0.8);
  grad.addColorStop(0, top);
  grad.addColorStop(1, hor);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

function bodyPos(tau, w, h) {
  /* sol de 0.22 a 0.78; a lua usa o mesmo arco meio ciclo depois */
  const k = (tau - 0.2) / 0.6;
  return { x: lerp(-0.05, 1.05, k) * w, y: h * 0.72 - Math.sin(Math.PI * clamp(k)) * h * 0.58, up: k > 0 && k < 1 };
}

function drawBodies(c, tau, night, clouds, dt) {
  const { g, w, h } = c;
  g.clearRect(0, 0, w, h);
  const sun = bodyPos(tau, w, h);
  const moon = bodyPos((tau + 0.5) % 1, w, h);
  const R = h * 0.055;
  if ( sun.up ) {
    const warm = clamp(1 - Math.sin(Math.PI * clamp((tau - 0.2) / 0.6)) * 1.6);
    const glow = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, R * 6);
    glow.addColorStop(0, `rgba(255,${Math.round(lerp(240, 170, warm))},${Math.round(lerp(190, 90, warm))},.55)`);
    glow.addColorStop(1, "rgba(255,200,120,0)");
    g.fillStyle = glow;
    g.fillRect(sun.x - R * 6, sun.y - R * 6, R * 12, R * 12);
    g.fillStyle = mix("#fffbe8", "#ff9a4a", warm);
    g.beginPath();
    g.arc(sun.x, sun.y, R, 0, TAU);
    g.fill();
  }
  if ( moon.up ) {
    g.fillStyle = `rgba(240,236,214,${0.35 + 0.65 * night})`;
    g.beginPath();
    g.arc(moon.x, moon.y, R * 0.75, 0, TAU);
    g.fill();
    g.fillStyle = `rgba(200,195,175,${0.3 * night})`;
    for ( const [dx, dy, r] of [[-0.25, -0.2, 0.18], [0.2, 0.15, 0.22], [0.05, -0.35, 0.1]] ) {
      g.beginPath();
      g.arc(moon.x + dx * R, moon.y + dy * R, r * R, 0, TAU);
      g.fill();
    }
  }
  const twilight = clamp(1 - Math.min(Math.abs(tau - 0.25), Math.abs(tau - 0.75)) / 0.07);
  const [cr, cg, cb] = hexToRgb(mix(mix("#ffffff", "#ffb08a", twilight), "#30364e", night));
  for ( const cl of clouds ) {
    cl.x += cl.v * dt / 1000 * 4;
    if ( cl.x > 1.2 ) cl.x -= 1.4;
    const x = cl.x * w;
    const y = cl.y * h;
    const s = cl.s * h * 0.12;
    g.fillStyle = `rgba(${cr},${cg},${cb},${0.55 - night * 0.3})`;
    for ( const [dx, dy, r] of [[-1.2, 0.2, 0.7], [-0.4, -0.2, 1], [0.5, 0, 0.85], [1.3, 0.25, 0.6]] ) {
      g.beginPath();
      g.ellipse(x + dx * s, y + dy * s, r * s * 1.4, r * s * 0.75, 0, 0, TAU);
      g.fill();
    }
  }
}

function drawLand(c, layers, lights, tau, night) {
  const { g, w, h } = c;
  g.clearRect(0, 0, w, h);
  const scale = Math.max(w / 1600, h / 900);
  g.save();
  g.translate((w - 1600 * scale) / 2, h - 900 * scale);
  g.scale(scale, scale);
  const [, hor] = skyAt(tau);
  for ( const L of layers ) {
    let col = mix(L.day, L.night, night);
    if ( L.haze ) col = mix(col, hor, L.haze * 0.6);
    g.fillStyle = col;
    g.fill(L.p);
    if ( L.sea ) {
      /* reflexo do sol ou da lua */
      const sun = bodyPos(tau, 1600, 900);
      const moon = bodyPos((tau + 0.5) % 1, 1600, 900);
      const b = sun.up ? sun : moon.up ? moon : null;
      if ( b ) {
        g.fillStyle = sun.up ? "rgba(255,220,160,.35)" : "rgba(220,230,255,.22)";
        for ( let y = 650; y < 900; y += 9 ) {
          const wl = 30 + (y - 640) * 0.5;
          g.fillRect(b.x - wl / 2 + Math.sin(y * 0.3) * 8, y, wl, 2.5);
        }
      }
    }
  }
  if ( night > 0.05 ) {
    for ( const [x, y, lw, lh, ph] of lights ) {
      g.fillStyle = `rgba(255,${200 + Math.round(ph * 30)},120,${night * 0.9})`;
      g.fillRect(x, y, lw, lh);
    }
  }
  g.restore();
}
