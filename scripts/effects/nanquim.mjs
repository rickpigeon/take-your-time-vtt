/**
 * Mancha de tinta: gotas caem, se espalham em manchas irregulares até cobrir a tela e, na saída,
 * a tinta se desfaz em buracos que crescem e revelam o jogo.
 */
import { TAU, clamp, easeInOut, easeOut, makeRng, smooth } from "../art.mjs";

const INKS = {
  nanquim: { label: "Nanquim (preto)", colors: ["#0b0b10"], paper: "#0b0b10", gloss: false },
  sangue: { label: "Sangue", colors: ["#4d0007", "#6a0510"], paper: "#3a0006", gloss: true },
  aquarela: { label: "Aquarela", colors: ["#2b4c7e", "#7e2b5c", "#2b7e6a", "#c27a2a"], paper: "#1d2436", soft: true },
  dourada: { label: "Tinta dourada", colors: ["#b38a2e", "#d9b457"], paper: "#2a1f0c", gloss: true, gold: true },
  veneno: { label: "Veneno", colors: ["#1c4d12", "#2f7a1d"], paper: "#0f2a0a", gloss: true }
};

export default {
  id: "nanquim",
  label: "Mancha de tinta",
  group: "Transições",
  icon: "fa-solid fa-paintbrush",
  hint: "Gotas de tinta se espalham até cobrir tudo e depois se desfazem. Nanquim, sangue, aquarela, dourada ou veneno.",
  caption: "pincel",
  timing: { enter: 1500, exit: 1500 },
  defaults: { duracao: 6, titulo: "", subtitulo: "", posicao: "centro", corTexto: "#f4ecdc" },
  fields: [
    { key: "tinta", type: "select", label: "Tinta", choices: Object.fromEntries(Object.entries(INKS).map(([k, v]) => [k, v.label])), default: "nanquim" },
    { key: "cor", type: "color", optional: true, label: "Cor própria da tinta", default: "", sample: o => (INKS[o.tinta] ?? INKS.nanquim).colors[0] },
    { key: "manchas", type: "number", label: "Número de manchas", min: 3, max: 14, step: 1, default: 7 },
    { key: "respingos", type: "boolean", label: "Respingos em volta", default: true },
    { key: "textura", type: "boolean", label: "Textura de papel durante a espera", default: true }
  ],

  build(ctx, o) {
    const ink = INKS[o.tinta] ?? INKS.nanquim;
    const colors = o.cor ? [o.cor] : ink.colors;
    const fill = o.cor || ink.paper;
    const rng = makeRng(ctx.seed ^ 0x1c4a);
    ctx.root.classList.add(`nq-${o.tinta}`);
    const paper = ctx.div("nq-paper");
    paper.style.background = fill;
    if ( o.textura ) ctx.div("nq-grain", paper);
    const cv = ctx.canvas("nq-canvas", ctx.root, { res: 0.75 });

    /* manchas em grade embaralhada, para que juntas cubram tudo */
    const n = Math.round(o.manchas);
    const cols = Math.ceil(Math.sqrt(n * 16 / 9));
    const rows = Math.ceil(n / cols);
    const blobs = [];
    for ( let i = 0; i < n; i++ ) {
      const cx = ((i % cols) + rng.range(0.15, 0.85)) / cols;
      const cy = (Math.floor(i / cols) + rng.range(0.15, 0.85)) / rows;
      blobs.push(makeBlob(rng, cx, cy, i === 0 ? 0 : rng.range(0.05, 0.5), rng.pick(colors)));
    }
    blobs.sort((a, b) => a.delay - b.delay);
    const holes = Array.from({ length: n + 3 }, (_, i) => makeBlob(rng, rng.range(0.05, 0.95), rng.range(0.05, 0.95), i === 0 ? 0 : rng.range(0.05, 0.5), "#000"));

    const drawBlob = (g, b, r, w, h, holeMode) => {
      if ( r <= 0 ) return;
      const cx = b.x * w;
      const cy = b.y * h;
      g.beginPath();
      const N = b.edge.length;
      for ( let i = 0; i <= N; i++ ) {
        const a = (i / N) * TAU;
        const rr = r * (1 + b.edge[i % N]);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.92;
        if ( i ) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.closePath();
      g.fill();
      if ( !o.respingos ) return;
      for ( const d of b.drops ) {
        const appear = clamp((r / b.max - d.at) / 0.15);
        if ( appear <= 0 ) continue;
        const dr = d.r * Math.min(w, h) * easeOut(appear);
        const dx = cx + Math.cos(d.a) * r * d.dist;
        const dy = cy + Math.sin(d.a) * r * d.dist;
        g.beginPath();
        g.ellipse(dx, dy, dr * (holeMode ? 1 : d.sx), dr, d.a, 0, TAU);
        g.fill();
      }
    };

    ctx.frame(({ phase, p }) => {
      const { g, w, h } = cv;
      const diag = Math.hypot(w, h);
      g.clearRect(0, 0, w, h);
      if ( phase === "in" ) {
        paper.style.opacity = String(smooth(clamp((p - 0.82) / 0.18)));
        if ( ink.soft ) {
          g.shadowColor = "rgba(0,0,0,.35)";
          g.shadowBlur = 14;
        }
        for ( const b of blobs ) {
          const local = clamp((p - b.delay) / (1 - b.delay));
          const r = grow(local) * b.max * diag;
          g.fillStyle = b.color;
          g.globalAlpha = ink.soft ? 0.88 : 1;
          drawBlob(g, b, r, w, h, false);
        }
        g.globalAlpha = 1;
        g.shadowBlur = 0;
        if ( ink.gloss ) drawGloss(g, blobs, p, w, h, diag, ink.gold);
      }
      else if ( phase === "hold" ) {
        paper.style.opacity = "1";
      }
      else {
        /* saída: buracos crescem e mostram o que está atrás */
        paper.style.opacity = "0";
        g.fillStyle = fill;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "destination-out";
        g.fillStyle = "#000";
        for ( const b of holes ) {
          const local = clamp((p - b.delay) / (1 - b.delay));
          drawBlob(g, b, grow(local) * b.max * diag * 1.1, w, h, true);
        }
        g.globalCompositeOperation = "source-over";
      }
    });
    ctx.onPhase(phase => {
      if ( phase === "hold" ) cv.g.clearRect(0, 0, cv.w, cv.h);
    });
  }
};

/** Começa com um impacto rápido e depois se espalha devagar, como tinta no papel. */
function grow(t) {
  return 0.18 * easeOut(clamp(t / 0.12)) + 0.82 * easeInOut(t);
}

function makeBlob(rng, x, y, delay, color) {
  const N = 72;
  const waves = [[rng.int(3, 5), rng.range(0.06, 0.12), rng() * TAU], [rng.int(7, 11), rng.range(0.03, 0.06), rng() * TAU], [rng.int(17, 25), rng.range(0.01, 0.025), rng() * TAU]];
  const edge = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU;
    return waves.reduce((s, [f, amp, ph]) => s + Math.sin(a * f + ph) * amp, 0);
  });
  const drops = Array.from({ length: rng.int(5, 11) }, () => ({
    a: rng() * TAU, dist: rng.range(1.08, 1.55), r: rng.range(0.004, 0.016), at: rng.range(0.15, 0.7), sx: rng.range(1, 2.2)
  }));
  return { x, y, delay, color, edge, drops, max: rng.range(0.34, 0.5) };
}

/** Brilho molhado na borda de cima de cada mancha (sangue, veneno, ouro). */
function drawGloss(g, blobs, p, w, h, diag, gold) {
  g.save();
  g.globalCompositeOperation = "source-atop";
  for ( const b of blobs ) {
    const local = clamp((p - b.delay) / (1 - b.delay));
    const r = grow(local) * b.max * diag;
    if ( r <= 2 ) continue;
    const cx = b.x * w - r * 0.25;
    const cy = b.y * h - r * 0.3;
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.7);
    grad.addColorStop(0, gold ? "rgba(255,240,180,.35)" : "rgba(255,255,255,.14)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  g.restore();
}
