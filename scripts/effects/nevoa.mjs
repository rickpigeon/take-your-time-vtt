/**
 * Névoa: bancos de neblina, fumaça ou miasma sobem até cobrir a tela. Dentro dela podem
 * aparecer vultos ou pares de olhos que piscam e somem.
 */
import { TAU, clamp, makeRng, smooth } from "../art.mjs";

const KINDS = {
  nevoa: { label: "Neblina", base: ["#11161c", "#3a444f"], puff: [178, 188, 200], eyes: "#ffe9a8" },
  fumaca: { label: "Fumaça", base: ["#070707", "#1e1d1c"], puff: [84, 80, 76], eyes: "#ff9a3c" },
  miasma: { label: "Miasma (verde)", base: ["#030805", "#132616"], puff: [86, 140, 66], eyes: "#e6ff6a" },
  sombra: { label: "Sombra (roxa)", base: ["#030105", "#150a20"], puff: [70, 42, 104], eyes: "#ff3b4a" },
  sangue: { label: "Bruma vermelha", base: ["#080203", "#2a090d"], puff: [130, 34, 40], eyes: "#ffd36a" }
};

const FIGURES = [
  "M50 0 C64 0 70 14 68 28 C80 40 86 70 84 120 L88 220 L12 220 L16 120 C14 70 20 40 32 28 C30 14 36 0 50 0Z",
  "M46 0 C60 -2 68 12 64 30 L78 46 C92 80 96 140 98 220 L4 220 C6 150 10 90 24 50 L34 30 C30 12 34 2 46 0Z",
  "M52 4 C64 4 68 16 66 28 C76 34 80 52 80 72 L84 130 L74 132 L72 220 L30 220 L28 132 L18 130 L22 72 C22 52 28 34 38 28 C36 16 40 4 52 4Z"
];

export default {
  id: "nevoa",
  label: "Névoa",
  group: "Ambiente",
  icon: "fa-solid fa-smog",
  hint: "Neblina, fumaça, miasma ou sombra cobrindo a tela. Pode esconder vultos ou olhos que piscam no escuro.",
  caption: "cinema",
  timing: { enter: 2400, exit: 2400 },
  defaults: { duracao: 8, titulo: "", subtitulo: "", posicao: "centro" },
  fields: [
    { key: "tipo", type: "select", label: "Tipo", choices: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), default: "nevoa" },
    { key: "presenca", type: "select", label: "Dentro da névoa", choices: { nada: "Nada", vultos: "Vultos", olhos: "Olhos no escuro", ambos: "Vultos e olhos" }, default: "nada" },
    { key: "densidade", type: "number", label: "Densidade", min: 0.4, max: 1.6, step: 0.1, unit: "×", default: 1 },
    { key: "velocidade", type: "number", label: "Velocidade do vento", min: 0.2, max: 3, step: 0.1, unit: "×", default: 1 },
    { key: "corOlhos", type: "color", optional: true, label: "Cor dos olhos", default: "", sample: o => (KINDS[o.tipo] ?? KINDS.nevoa).eyes }
  ],

  build(ctx, o) {
    const kind = KINDS[o.tipo] ?? KINDS.nevoa;
    const rng = makeRng(ctx.seed ^ 0x2e0a);
    const base = ctx.div("nv2-base");
    base.style.background = `radial-gradient(ellipse at 50% 60%, ${kind.base[1]}, ${kind.base[0]} 80%)`;
    const back = ctx.canvas("nv2-back", ctx.root, { res: 0.5 });
    const mid = ctx.div("nv2-mid");
    const front = ctx.canvas("nv2-front", ctx.root, { res: 0.5 });
    ctx.div("nv2-vignette");

    /* sprite de nuvem macia, desenhado uma vez */
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 256;
    const sg = sprite.getContext("2d");
    const [r, gg, b] = kind.puff;
    for ( let i = 0; i < 14; i++ ) {
      const x = 128 + rng.range(-50, 50);
      const y = 128 + rng.range(-34, 34);
      const rad = rng.range(40, 90);
      const grad = sg.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${r},${gg},${b},.16)`);
      grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      sg.fillStyle = grad;
      sg.beginPath();
      sg.arc(x, y, rad, 0, TAU);
      sg.fill();
    }

    const makePuffs = n => Array.from({ length: n }, () => ({
      x: rng.range(-0.3, 1.3), y: rng.range(0.05, 1.1), s: rng.range(0.6, 1.4), v: rng.range(0.012, 0.035), ph: rng() * TAU, rise: rng.range(0.5, 1.4)
    }));
    const backPuffs = makePuffs(Math.round(18 * o.densidade));
    const frontPuffs = makePuffs(Math.round(11 * o.densidade));

    const drawLayer = (c, puffs, dt, t, level, amount) => {
      const { g, w, h } = c;
      g.clearRect(0, 0, w, h);
      const k = dt / 1000 * o.velocidade;
      for ( const p of puffs ) {
        p.x += p.v * k;
        if ( p.x > 1.35 ) p.x -= 1.7;
        /* na entrada a névoa sobe de baixo; na saída se desfaz */
        const lift = (1 - smooth(level)) * 0.6 * p.rise;
        const y = (p.y + lift + Math.sin(t / 4000 + p.ph) * 0.02) * h;
        const size = p.s * h * 0.95;
        g.globalAlpha = clamp(amount * level * (0.75 + 0.25 * Math.sin(t / 3000 + p.ph)));
        g.drawImage(sprite, p.x * w - size, y - size * 0.6, size * 2, size * 1.2);
      }
      g.globalAlpha = 1;
    };

    /* vultos e olhos */
    const eyeColor = o.corOlhos || kind.eyes;
    const timers = [];
    const showFigure = () => {
      const fig = ctx.html(`<svg class="nv2-figure" viewBox="0 0 100 220" preserveAspectRatio="xMidYMax meet"><path d="${rng.pick(FIGURES)}"/></svg>`, mid);
      const h = rng.range(34, 62);
      fig.style.height = `${h}cqh`;
      fig.style.left = `${rng.range(8, 88)}%`;
      fig.style.bottom = `${rng.range(-6, 4)}cqh`;
      fig.style.setProperty("--blur", `${rng.range(0.3, 0.9)}cqh`);
      const life = rng.range(2600, 4200);
      fig.animate([{ opacity: 0 }, { opacity: rng.range(0.55, 0.85), offset: 0.35 }, { opacity: 0.5, offset: 0.7 }, { opacity: 0 }], { duration: life, easing: "ease-in-out", fill: "forwards" });
      ctx.after(life + 50, () => fig.remove());
    };
    const showEyes = () => {
      const pair = ctx.div("nv2-eyes", mid);
      pair.style.left = `${rng.range(8, 92)}%`;
      pair.style.top = `${rng.range(25, 78)}%`;
      const size = rng.range(0.9, 1.7);
      pair.style.setProperty("--s", size.toFixed(2));
      pair.style.setProperty("--eye", eyeColor);
      ctx.div("nv2-eye", pair);
      ctx.div("nv2-eye", pair);
      const life = rng.range(2200, 3600);
      pair.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: life, fill: "forwards" });
      pair.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(1)", offset: 0.46 }, { transform: "scaleY(0.08)", offset: 0.5 }, { transform: "scaleY(1)", offset: 0.54 }, { transform: "scaleY(1)" }], { duration: life, easing: "linear" });
      ctx.after(life + 50, () => pair.remove());
    };
    const wantFig = o.presenca === "vultos" || o.presenca === "ambos";
    const wantEyes = o.presenca === "olhos" || o.presenca === "ambos";
    const loop = (fn, min, max, first) => {
      const go = () => {
        if ( ctx.phase() !== "out" ) fn();
        timers.push(ctx.after(rng.range(min, max), go));
      };
      timers.push(ctx.after(first, go));
    };
    if ( wantFig ) loop(showFigure, 1400, 2600, ctx.timing.enter * 0.6);
    if ( wantEyes ) {
      loop(showEyes, 700, 1600, ctx.timing.enter * 0.7);
      loop(showEyes, 1100, 2200, ctx.timing.enter * 0.9);
    }

    ctx.frame(({ dt, t, phase, p: prog }) => {
      const level = phase === "in" ? smooth(prog) : phase === "out" ? 1 - smooth(prog) : 1;
      base.style.opacity = clamp(level * 1.15).toFixed(3);
      ctx.root.style.setProperty("--nv2-level", level.toFixed(3));
      drawLayer(back, backPuffs, dt, t, level, 0.8);
      drawLayer(front, frontPuffs, dt, t, level, 0.55);
    });
  }
};
