/**
 * Portal dimensional: um vórtice se abre, gira com partículas sendo sugadas e, na saída,
 * a câmera mergulha nele até a cor tomar a tela.
 */
import { TAU, clamp, easeIn, easeOut, makeRng, rgba } from "../art.mjs";

const PALETTES = {
  violeta: { a: "#b44dff", b: "#3a0ca3", c: "#f1d1ff", bg: "#07020f", label: "Violeta do abismo" },
  infernal: { a: "#ff5a1f", b: "#8a0000", c: "#ffd27a", bg: "#100201", label: "Infernal (brasa)" },
  esmeralda: { a: "#2bf0a0", b: "#0a5a5a", c: "#d4ffe9", bg: "#010c08", label: "Esmeralda feérica" },
  glacial: { a: "#6ad8ff", b: "#1d3f9e", c: "#effbff", bg: "#020812", label: "Glacial" },
  sombra: { a: "#8c7cff", b: "#120a2a", c: "#c9c2ff", bg: "#000000", label: "Sombra (quase preto)" },
  dourado: { a: "#ffd257", b: "#a8621a", c: "#fff6d6", bg: "#0d0802", label: "Dourado sagrado" }
};

const PALETTE_CHOICES = { ...Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.label])), personalizada: "Personalizada (abaixo)" };

const FRAMES = {
  anel: "Anel de runas",
  arco: "Arco de pedra",
  fenda: "Fenda rasgada (sem moldura)"
};

export default {
  id: "portal",
  label: "Portal dimensional",
  group: "Portas e portais",
  icon: "fa-solid fa-hurricane",
  hint: "Um vórtice se abre no escuro, suga partículas e, na saída, a câmera mergulha nele.",
  caption: "cinema",
  timing: { enter: 1600, exit: 1500 },
  defaults: { duracao: 7, titulo: "", subtitulo: "", posicao: "baixo", corTexto: "#f4ecff" },
  fields: [
    { key: "cores", type: "select", label: "Cores", choices: PALETTE_CHOICES, default: "violeta" },
    { key: "corA", type: "color", label: "Cor principal (personalizada)", default: "#b44dff" },
    { key: "corB", type: "color", label: "Cor profunda (personalizada)", default: "#3a0ca3" },
    { key: "moldura", type: "select", label: "Moldura", choices: FRAMES, default: "anel" },
    { key: "particulas", type: "number", label: "Partículas", min: 0, max: 2, step: 0.1, unit: "×", default: 1 },
    { key: "mergulho", type: "boolean", label: "Mergulhar no portal na saída", default: true }
  ],

  build(ctx, o) {
    const pal = o.cores === "personalizada"
      ? { a: o.corA, b: o.corB, c: "#ffffff", bg: "#05030a" }
      : (PALETTES[o.cores] ?? PALETTES.violeta);
    const rng = makeRng(ctx.seed ^ 0x9071a1);
    ctx.vars({ "--po-a": pal.a, "--po-b": pal.b, "--po-c": pal.c, "--po-bg": pal.bg });
    ctx.root.classList.add(`po-frame-${o.moldura}`);

    ctx.div("po-backdrop");
    const stage = ctx.div("po-stage");
    ctx.div("po-glow", stage);
    const gate = ctx.div("po-gate", stage);
    const disc = ctx.div("po-disc", gate);
    const arms = ctx.canvas("po-arms", disc, { res: 0.8 });
    ctx.div("po-core", disc);
    if ( o.moldura === "fenda" ) {
      const pts = [];
      const n = 28;
      for ( let i = 0; i < n; i++ ) {
        const a = (i / n) * TAU;
        const r = 1 + (rng() - 0.5) * 0.22 + (i % 2 ? -0.08 : 0.06);
        pts.push(`${(50 + Math.cos(a) * 50 * r * 0.98).toFixed(1)}% ${(50 + Math.sin(a) * 50 * r * 0.98).toFixed(1)}%`);
      }
      disc.style.clipPath = `polygon(${pts.join(",")})`;
    }
    else ctx.div("po-rim", gate);
    if ( o.moldura === "anel" ) gate.append(runeRing(rng));
    if ( o.moldura === "arco" ) gate.append(stoneArch(rng));
    const cv = ctx.canvas("po-particles", stage, { res: 0.9 });
    const flash = ctx.div("po-flash");

    /* partículas em espiral, desenhadas em coordenadas da tela */
    const count = Math.round(260 * o.particulas);
    const parts = Array.from({ length: count }, () => spawn(rng, true));
    const fenda = o.moldura === "fenda";
    let suction = 0.35;
    let rot = 0;
    ctx.frame(({ dt, phase, p }) => {
      /* braços do vórtice, dentro do disco */
      {
        const { g, w, h } = arms;
        g.clearRect(0, 0, w, h);
        rot += (dt / 1000) * (1.1 + suction * 1.6);
        const cx = w / 2;
        const cy = h / 2;
        const Rx = w * 0.56;
        const Ry = h * 0.56;
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        for ( const pass of [0, 1] ) {
          for ( let k = 0; k < 5; k++ ) {
            let px = cx;
            let py = cy;
            for ( let i = 1; i <= 36; i++ ) {
              const r = i / 36;
              const a = rot + (k * TAU) / 5 - Math.log(0.06 + r) * 2.4;
              const x = cx + Math.cos(a) * r * Rx;
              const y = cy + Math.sin(a) * r * Ry;
              g.strokeStyle = rgba(r < 0.35 ? pal.c : pal.a, (pass ? 0.55 : 0.18) * (1 - r * 0.7));
              g.lineWidth = pass ? 0.6 + r * Math.min(w, h) * 0.035 : 2 + r * Math.min(w, h) * 0.12;
              g.beginPath();
              g.moveTo(px, py);
              g.lineTo(x, y);
              g.stroke();
              px = x;
              py = y;
            }
          }
        }
        g.globalCompositeOperation = "source-over";
      }
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      const lvl = phase === "in" ? easeOut(p) : phase === "out" ? 1 : 1;
      suction = phase === "out" ? 0.35 + easeIn(p) * 3 : phase === "in" ? 0.2 + p * 0.15 : 0.35;
      const R = Math.min(w, h) * 0.62;
      const cx = w / 2;
      const cy = h / 2;
      g.globalCompositeOperation = "lighter";
      for ( const pt of parts ) {
        const k = dt / 1000;
        pt.a += (pt.spin * (1.3 - pt.r)) * k * (1 + suction);
        pt.r -= pt.speed * k * (0.4 + suction) * (0.3 + pt.r);
        if ( pt.r < 0.16 ) Object.assign(pt, spawn(rng, false));
        const sx = fenda ? 0.55 : 1;
        const x = cx + Math.cos(pt.a) * pt.r * R * sx;
        const y = cy + Math.sin(pt.a) * pt.r * R * (fenda ? 1.1 : 0.92);
        const tail = pt.spin * 0.08 * (1 + suction);
        const x2 = cx + Math.cos(pt.a - tail) * (pt.r + 0.02) * R * sx;
        const y2 = cy + Math.sin(pt.a - tail) * (pt.r + 0.02) * R * (fenda ? 1.1 : 0.92);
        const alpha = clamp((1 - pt.r) * 1.6) * clamp((pt.r - 0.16) * 6) * lvl * pt.alpha;
        g.strokeStyle = rgba(pt.hot ? pal.c : pal.a, alpha);
        g.lineWidth = pt.size;
        g.beginPath();
        g.moveTo(x2, y2);
        g.lineTo(x, y);
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
    });

    const { enter, exit } = ctx.timing;
    ctx.tween(gate, [
      { transform: "scale(0.02, 0.02) rotate(-40deg)", opacity: 0 },
      { transform: "scale(0.06, 0.9) rotate(-10deg)", opacity: 1, offset: 0.35 },
      { transform: "scale(1.08, 1.02) rotate(4deg)", offset: 0.75 },
      { transform: "scale(1, 1) rotate(0deg)", opacity: 1 }
    ], { duration: enter, easing: "cubic-bezier(.2,.7,.2,1)" });
    ctx.tween(flash, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 0.55, offset: 0.38 }, { opacity: 0 }], { duration: enter });

    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      if ( o.mergulho ) {
        ctx.tween(stage, [{ transform: "scale(1)" }, { transform: "scale(1.15)", offset: 0.25 }, { transform: "scale(9)" }], {
          duration: exit, easing: "cubic-bezier(.6,0,.9,.6)"
        });
        ctx.tween(flash, [{ opacity: 0, background: pal.c }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], { duration: exit });
      }
      else {
        ctx.tween(gate, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.02, 0.9)", opacity: 1, offset: 0.6 }, { transform: "scale(0, 0)", opacity: 0 }], {
          duration: exit, easing: "cubic-bezier(.6,0,.4,1)"
        });
      }
    });
  }
};

function spawn(rng, initial) {
  return {
    a: rng() * TAU,
    r: initial ? rng.range(0.2, 1.3) : rng.range(1, 1.35),
    spin: rng.range(0.6, 1.6),
    speed: rng.range(0.12, 0.3),
    size: rng.range(0.6, 2.2),
    alpha: rng.range(0.35, 1),
    hot: rng() < 0.25
  };
}

function runeRing(rng) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-100 -100 200 200");
  svg.classList.add("po-runes");
  let marks = "";
  const glyph = (cx, cy, s, rot) => {
    let d = "";
    for ( let i = 0, n = rng.int(2, 4); i < n; i++ ) {
      d += `M${(rng.range(-1, 1) * s).toFixed(1)} ${(rng.range(-1, 1) * s).toFixed(1)}L${(rng.range(-1, 1) * s).toFixed(1)} ${(rng.range(-1, 1) * s).toFixed(1)}`;
    }
    return `<path transform='translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(0)})' d='${d}'/>`;
  };
  const n = 28;
  for ( let i = 0; i < n; i++ ) {
    const a = (i / n) * Math.PI * 2;
    marks += glyph(Math.cos(a) * 88, Math.sin(a) * 88, 3.6, (a * 180) / Math.PI + 90);
  }
  svg.innerHTML = "<circle r='96' class='po-ring-line'/><circle r='80' class='po-ring-line'/>"
    + "<circle r='99' class='po-ring-dash'/>"
    + `<g class='po-glyphs'>${marks}</g>`;
  return svg;
}

function stoneArch(rng) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-110 -110 220 220");
  svg.classList.add("po-arch");
  let stones = "";
  const n = 15;
  for ( let i = 0; i < n; i++ ) {
    const a0 = Math.PI * 0.92 + (i / n) * Math.PI * 1.16;
    const a1 = Math.PI * 0.92 + ((i + 1) / n) * Math.PI * 1.16;
    const r0 = 92;
    const r1 = 108 + rng.range(-2, 3);
    const p = (r, a) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    const shade = Math.round(rng.range(62, 92));
    stones += `<path d='M${p(r0, a0 + 0.01)}L${p(r1, a0 + 0.01)}L${p(r1, a1 - 0.01)}L${p(r0, a1 - 0.01)}Z' fill='rgb(${shade},${shade - 4},${shade - 10})'/>`;
    if ( rng() < 0.6 ) stones += `<path class='po-crack' d='M${p(r0 + 2, (a0 + a1) / 2)}L${p((r0 + r1) / 2, (a0 + a1) / 2 + 0.02)}L${p(r1 - 2, (a0 + a1) / 2 - 0.01)}'/>`;
  }
  for ( let y = 6, row = 0; y < 150; y += 13, row++ ) {
    for ( const side of [-1, 1] ) {
      const shade = Math.round(rng.range(60, 88));
      const x = side < 0 ? -109 : 92;
      stones += `<rect x='${x + (row % 2 ? 1 : 0)}' y='${y}' width='${16 + (row % 2 ? -1 : 1)}' height='12' rx='1' fill='rgb(${shade},${shade - 4},${shade - 10})'/>`;
    }
  }
  svg.innerHTML = stones;
  return svg;
}
