/**
 * Revoada: uma nuvem de corvos, morcegos, borboletas, pétalas ou folhas atravessa a tela,
 * cobre tudo e depois vai embora levando a cobertura junto.
 */
import { TAU, clamp, makeRng, smooth } from "../art.mjs";

const KINDS = {
  corvos: { label: "Corvos", cover: ["#0f1115", "#2a2e36"], colors: ["#050505", "#0d0d10", "#17171c"], fly: true, size: [14, 40] },
  morcegos: { label: "Morcegos", cover: ["#0b0612", "#2a1636"], colors: ["#040206", "#0c0710", "#160c1c"], fly: true, bat: true, size: [12, 34] },
  borboletas: { label: "Borboletas", cover: ["#14261d", "#3d5a3a"], colors: ["#ffcf4a", "#ff7a3d", "#62c6ff", "#e66bff", "#ffffff"], butterfly: true, size: [10, 24] },
  petalas: { label: "Pétalas", cover: ["#3a1a2a", "#8a4a64"], colors: ["#ffd6e4", "#ffb9d0", "#ff9cbc", "#fff0f5"], petal: true, size: [7, 16] },
  folhas: { label: "Folhas de outono", cover: ["#2a1608", "#6b3812"], colors: ["#e8a33a", "#d2611f", "#b83a1a", "#f2c84b", "#8c4a1c"], leaf: true, size: [10, 22] },
  cartas: { label: "Cartas de baralho", cover: ["#0e1a2a", "#2b3f5c"], colors: ["#f8f3e6", "#efe6cf"], card: true, size: [14, 26] }
};

export default {
  id: "revoada",
  label: "Revoada",
  group: "Transições",
  icon: "fa-solid fa-crow",
  hint: "Uma nuvem de corvos, morcegos, borboletas, pétalas, folhas ou cartas cobre a tela inteira e depois vai embora.",
  caption: "cinema",
  timing: { enter: 2000, exit: 2200 },
  defaults: { duracao: 7, titulo: "", subtitulo: "", posicao: "centro" },
  fields: [
    { key: "tipo", type: "select", label: "O que voa", choices: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), default: "corvos" },
    { key: "densidade", type: "number", label: "Quantidade", min: 0.3, max: 2, step: 0.1, unit: "×", default: 1 },
    { key: "direcao", type: "select", label: "Direção", choices: { direita: "Da esquerda para a direita", esquerda: "Da direita para a esquerda", cima: "De baixo para cima" }, default: "direita" },
    { key: "corFundo", type: "color", optional: true, label: "Cor da cobertura", default: "", sample: o => (KINDS[o.tipo] ?? KINDS.corvos).cover[0], hint: "Em automático, combina com o que voa." },
    { key: "corParticula", type: "color", optional: true, label: "Cor dos bichos / pétalas", default: "", sample: o => (KINDS[o.tipo] ?? KINDS.corvos).colors[0] }
  ],

  build(ctx, o) {
    const kind = KINDS[o.tipo] ?? KINDS.corvos;
    const rng = makeRng(ctx.seed ^ 0x7e0a);
    const cover = ctx.div("rv-cover");
    const c0 = o.corFundo || kind.cover[0];
    const c1 = o.corFundo ? `color-mix(in srgb, ${o.corFundo} 70%, #fff)` : kind.cover[1];
    cover.style.background = `radial-gradient(ellipse at 50% 45%, ${c1}, ${c0} 75%)`;
    const cv = ctx.canvas("rv-canvas", ctx.root, { res: 1 });
    const colors = o.corParticula ? [o.corParticula] : kind.colors;
    const dir = o.direcao;
    const flock = [];
    const MAX = Math.round(2200 * o.densidade);
    let acc = 0;

    const spawn = burst => {
      const depth = rng.range(0.35, 1);
      /* alguns passam bem perto da câmera */
      const close = burst && rng() < 0.04 ? rng.range(2, 3.2) : 1;
      const s = rng.range(kind.size[0], kind.size[1]) * depth * close;
      const speed = rng.range(0.55, 0.95) * (burst ? 1.2 : 0.7) * (0.6 + depth * 0.5) * (close > 1 ? 1.4 : 1);
      const p = { depth, s, ph: rng() * TAU, fs: rng.range(9, 15), color: rng.pick(colors), rot: rng() * TAU, vr: rng.range(-3, 3), wob: rng.range(0.02, 0.07) };
      if ( kind.petal || kind.leaf || kind.card ) {
        /* caem em diagonal, levados pelo vento */
        /* entram pela borda de cima e pela lateral de onde vem o vento */
        const side = dir !== "cima" && rng() < 0.45;
        if ( dir === "cima" ) {
          p.x = rng.range(-0.1, 1.1);
          p.y = rng.range(1.02, 1.15);
        }
        else if ( side ) {
          p.x = dir === "esquerda" ? rng.range(1.02, 1.12) : rng.range(-0.12, -0.02);
          p.y = rng.range(-0.1, 0.95);
        }
        else {
          p.x = rng.range(-0.15, 1.15);
          p.y = rng.range(-0.15, -0.02);
        }
        p.vx = (dir === "esquerda" ? -1 : dir === "cima" ? rng.range(-0.3, 0.3) : 1) * speed * 0.6;
        p.vy = (dir === "cima" ? -1 : 1) * speed * 0.55;
      }
      else if ( dir === "cima" ) {
        p.x = rng.range(-0.05, 1.05);
        p.y = rng.range(1.05, 1.3);
        p.vx = rng.range(-0.06, 0.06);
        p.vy = -speed;
      }
      else {
        p.x = dir === "esquerda" ? rng.range(1.04, 1.3) : rng.range(-0.3, -0.04);
        p.y = rng.range(-0.05, 1.05);
        p.vx = (dir === "esquerda" ? -1 : 1) * speed;
        p.vy = rng.range(-0.05, 0.05);
      }
      flock.push(p);
    };

    ctx.frame(({ dt, t, phase, p: prog, level }) => {
      const { g, w, h } = cv;
      const k = dt / 1000;
      /* quantos nascem por segundo em cada fase */
      let rate;
      if ( phase === "in" ) rate = 1700 * smooth(Math.min(1, prog * 2.2));
      else if ( phase === "hold" ) rate = 90;
      else rate = prog < 0.5 ? 1500 : 0;
      acc += rate * o.densidade * k;
      while ( acc >= 1 ) {
        acc -= 1;
        if ( flock.length < MAX ) spawn(phase !== "hold");
      }
      /* a cobertura chega atrás da onda e sai junto com a última */
      const coverLevel = phase === "in" ? smooth(clamp((prog - 0.3) / 0.6)) : phase === "out" ? 1 - smooth(clamp((prog - 0.15) / 0.6)) : 1;
      cover.style.opacity = coverLevel.toFixed(3);

      g.clearRect(0, 0, w, h);
      const unit = h / 720;
      for ( let i = flock.length - 1; i >= 0; i-- ) {
        const b = flock[i];
        b.x += b.vx * k;
        b.y += b.vy * k + Math.sin(t / 600 + b.ph) * b.wob * k;
        b.rot += b.vr * k;
        if ( b.x < -0.45 || b.x > 1.45 || b.y < -0.35 || b.y > 1.4 ) {
          flock.splice(i, 1);
          continue;
        }
        const x = b.x * w;
        const y = b.y * h;
        const s = b.s * unit * (0.9 + 0.2 * level);
        g.globalAlpha = 0.55 + b.depth * 0.45;
        g.fillStyle = b.color;
        if ( kind.fly ) drawWing(g, x, y, s, Math.sin(t / 1000 * b.fs + b.ph), kind.bat, b.vx < 0);
        else if ( kind.butterfly ) drawButterfly(g, x, y, s, t / 1000 * b.fs * 1.4 + b.ph, b.color, b.rot);
        else if ( kind.petal ) drawPetal(g, x, y, s, b.rot, t / 700 + b.ph);
        else if ( kind.leaf ) drawLeaf(g, x, y, s, b.rot, t / 500 + b.ph);
        else drawCard(g, x, y, s, b.rot, t / 450 + b.ph, b.color);
      }
      g.globalAlpha = 1;
    });
  }
};

/** Pássaro/morcego visto de frente: duas asas que sobem e descem. */
function drawWing(g, x, y, s, flap, bat, left) {
  const up = flap * s * 0.75;
  g.beginPath();
  g.moveTo(x, y);
  if ( bat ) {
    g.quadraticCurveTo(x - s * 0.5, y - s * 0.35 - up * 0.4, x - s * 1.1, y - up);
    g.quadraticCurveTo(x - s * 0.9, y + s * 0.05 - up * 0.5, x - s * 0.75, y + s * 0.12 - up * 0.3);
    g.quadraticCurveTo(x - s * 0.55, y - s * 0.02 - up * 0.2, x - s * 0.4, y + s * 0.18 - up * 0.15);
    g.quadraticCurveTo(x - s * 0.22, y + s * 0.02, x, y + s * 0.22);
    g.quadraticCurveTo(x + s * 0.22, y + s * 0.02, x + s * 0.4, y + s * 0.18 - up * 0.15);
    g.quadraticCurveTo(x + s * 0.55, y - s * 0.02 - up * 0.2, x + s * 0.75, y + s * 0.12 - up * 0.3);
    g.quadraticCurveTo(x + s * 0.9, y + s * 0.05 - up * 0.5, x + s * 1.1, y - up);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.35 - up * 0.4, x, y);
  }
  else {
    const tail = left ? 1 : -1;
    g.quadraticCurveTo(x - s * 0.45, y - s * 0.3 - up * 0.3, x - s * 1.15, y - up);
    g.quadraticCurveTo(x - s * 0.5, y + s * 0.05 - up * 0.2, x - s * 0.15, y + s * 0.18);
    g.lineTo(x + tail * s * 0.12, y + s * 0.38);
    g.lineTo(x + s * 0.15, y + s * 0.18);
    g.quadraticCurveTo(x + s * 0.5, y + s * 0.05 - up * 0.2, x + s * 1.15, y - up);
    g.quadraticCurveTo(x + s * 0.45, y - s * 0.3 - up * 0.3, x, y);
  }
  g.fill();
}

function drawButterfly(g, x, y, s, beat, color, rot) {
  const open = Math.abs(Math.cos(beat));
  g.save();
  g.translate(x, y);
  g.rotate(Math.sin(rot) * 0.4);
  g.scale(0.25 + open * 0.75, 1);
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(-s * 0.45, -s * 0.25, s * 0.5, s * 0.38, -0.5, 0, TAU);
  g.ellipse(s * 0.45, -s * 0.25, s * 0.5, s * 0.38, 0.5, 0, TAU);
  g.fill();
  g.globalAlpha *= 0.85;
  g.beginPath();
  g.ellipse(-s * 0.3, s * 0.22, s * 0.3, s * 0.24, 0.4, 0, TAU);
  g.ellipse(s * 0.3, s * 0.22, s * 0.3, s * 0.24, -0.4, 0, TAU);
  g.fill();
  g.fillStyle = "#1a1208";
  g.fillRect(-s * 0.05, -s * 0.45, s * 0.1, s * 0.85);
  g.restore();
}

function drawPetal(g, x, y, s, rot, flip) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(flip)));
  g.beginPath();
  g.moveTo(0, -s);
  g.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.6, s * 0.7, 0, s);
  g.bezierCurveTo(-s * 0.6, s * 0.7, -s * 0.9, -s * 0.6, 0, -s);
  g.fill();
  g.restore();
}

function drawLeaf(g, x, y, s, rot, flip) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(0.2 + 0.8 * Math.abs(Math.cos(flip)), 1);
  g.beginPath();
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s);
  g.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s);
  g.fill();
  g.strokeStyle = "rgba(60,25,5,.55)";
  g.lineWidth = Math.max(0.6, s * 0.06);
  g.beginPath();
  g.moveTo(0, -s * 0.9);
  g.lineTo(0, s * 1.25);
  g.stroke();
  g.restore();
}

function drawCard(g, x, y, s, rot, flip, color) {
  const face = Math.cos(flip);
  g.save();
  g.translate(x, y);
  g.rotate(rot * 0.5);
  g.scale(Math.max(0.06, Math.abs(face)), 1);
  const cw = s * 0.72;
  const ch = s;
  g.fillStyle = face > 0 ? color : "#7a1d22";
  g.fillRect(-cw, -ch, cw * 2, ch * 2);
  g.strokeStyle = face > 0 ? "#b9ab8a" : "#e0c37a";
  g.lineWidth = Math.max(0.6, s * 0.06);
  g.strokeRect(-cw * 0.82, -ch * 0.86, cw * 1.64, ch * 1.72);
  if ( face > 0 ) {
    g.fillStyle = (Math.floor(rot * 10) & 1) ? "#b3261e" : "#1b1b1b";
    g.beginPath();
    g.moveTo(0, -s * 0.38);
    g.lineTo(s * 0.28, 0);
    g.lineTo(0, s * 0.38);
    g.lineTo(-s * 0.28, 0);
    g.fill();
  }
  g.restore();
}
