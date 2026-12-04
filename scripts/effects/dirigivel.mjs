/**
 * Barco voador: um casco de madeira com rotores (ou com balão) cruzando um mar de nuvens.
 */
import { drawStars, makeRng, uid } from "../art.mjs";
import { SKYSHIP, shipMarkup } from "./ships.mjs";

const SKIES = {
  dia: { label: "Dia", sky: ["#2f6fc0", "#86bde8", "#dceefa"], cloud: ["#ffffff", "#e6eef6", "#c9d7e6"], shade: "#9fb3cc", orb: "#fff9e0", orbAt: [80, 18], orbR: 5 },
  poente: { label: "Entardecer", sky: ["#3a2458", "#d26a6a", "#ffc27a"], cloud: ["#ffd7b0", "#f4b292", "#c98a8a"], shade: "#7d5070", orb: "#ffe1a0", orbAt: [22, 58], orbR: 9 },
  noite: { label: "Noite", sky: ["#030714", "#0b1734", "#1a2c57"], cloud: ["#44557d", "#34436a", "#25314f"], shade: "#141c33", orb: "#f3efdc", orbAt: [78, 16], orbR: 4.5, stars: true }
};

const MODELS = { helices: "Casco com rotores e hélice", balao: "Casco com balão", imagem: "Minha imagem (campo abaixo)" };

/** Banco de nuvens periódico (repete a cada 1000 de 2000). */
function cloudBank(rng, { base = 120, bump = [40, 90], H = 300 } = {}) {
  const bumps = [];
  let x = 0;
  while ( x < 1000 ) {
    const r = rng.range(bump[0], bump[1]);
    bumps.push({ x: x + r * 0.8, r, y: base - rng.range(0, r * 0.5) });
    x += r * rng.range(1.1, 1.6);
  }
  let d = `M0 ${H}`;
  for ( const k of [0, 1000] ) {
    for ( const b of bumps ) d += `M${(b.x + k).toFixed(1)} ${b.y.toFixed(1)}m${-b.r} 0a${b.r} ${b.r * 0.82} 0 1 0 ${2 * b.r} 0a${b.r} ${b.r * 0.82} 0 1 0 ${-2 * b.r} 0`;
  }
  d += `M0 ${base + 10}H2000V${H}H0Z`;
  return d;
}

export default {
  id: "dirigivel",
  label: "Barco voador",
  group: "Viagem",
  icon: "fa-solid fa-helicopter",
  hint: "Um barco de madeira com rotores ou com balão atravessando um mar de nuvens. Dia, entardecer ou noite.",
  caption: "cinema",
  timing: { enter: 1800, exit: 1800 },
  defaults: { duracao: 9, titulo: "", subtitulo: "", posicao: "baixo" },
  fields: [
    { key: "modelo", type: "select", label: "Barco", choices: MODELS, default: "helices" },
    { key: "imagem", type: "image", label: "Imagem do barco (de lado, proa para a direita)", default: "" },
    { key: "espelhar", type: "boolean", label: "Espelhar a imagem", default: false },
    { key: "ceu", type: "select", label: "Céu", choices: Object.fromEntries(Object.entries(SKIES).map(([k, v]) => [k, v.label])), default: "dia" },
    { key: "tamanho", type: "number", label: "Tamanho do barco", min: 20, max: 80, step: 1, unit: "%", default: 44 },
    { key: "corCasco", type: "color", label: "Cor do casco", default: "#4a2c15" },
    { key: "corBalao", type: "color", label: "Cor do balão", default: "#c8b9a0" }
  ],

  build(ctx, o) {
    const sky = SKIES[o.ceu] ?? SKIES.dia;
    const rng = makeRng(ctx.seed ^ 0xd161);
    ctx.vars({
      "--dg-sky0": sky.sky[0], "--dg-sky1": sky.sky[1], "--dg-sky2": sky.sky[2],
      "--dg-hull": o.corCasco, "--dg-env": o.corBalao, "--dg-size": `${o.tamanho}cqh`, "--dg-orb": sky.orb
    });
    ctx.root.classList.add(`dg-sky-${o.ceu}`, `dg-model-${o.modelo}`);
    const scene = ctx.div("dg-scene");
    ctx.div("dg-sky", scene);
    if ( sky.stars ) {
      const sc = ctx.canvas("dg-stars", scene, { maxDpr: 1 });
      const r2 = rng.fork();
      sc.onResize = c => drawStars(c.g, c.w, c.h, r2.fork(), { count: 240, yMax: 0.7 });
      sc.onResize(sc);
    }
    const orb = ctx.div("dg-orb", scene);
    orb.style.left = `${sky.orbAt[0]}%`;
    orb.style.top = `${sky.orbAt[1]}%`;
    orb.style.setProperty("--r", `${sky.orbR}cqh`);

    const bank = (cls, { bottom, height, dur, fill, shade, base, bump }) => {
      const el = ctx.div(`dg-bank ${cls}`, scene);
      el.style.bottom = `${bottom}%`;
      el.style.height = `${height}%`;
      el.style.animationDuration = `${dur}s`;
      const id = uid("dgShade");
      ctx.html(`<svg viewBox="0 0 2000 300" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fill}"/><stop offset="1" stop-color="${shade}"/></linearGradient></defs><path fill-rule="nonzero" d="${cloudBank(rng, { base, bump })}" fill="url(#${id})"/></svg>`, el);
      return el;
    };
    bank("dg-bank--far", { bottom: 22, height: 26, dur: 90, fill: sky.cloud[2], shade: sky.shade, base: 170, bump: [30, 70] });
    bank("dg-bank--mid", { bottom: 6, height: 30, dur: 55, fill: sky.cloud[1], shade: sky.shade, base: 140, bump: [40, 90] });

    const fly = ctx.div("dg-fly", scene);
    const bob = ctx.div("dg-bob", fly);
    if ( o.modelo === "imagem" && o.imagem ) {
      const img = ctx.img(o.imagem, "dg-img", bob);
      if ( o.espelhar ) img.classList.add("is-mirrored");
    }
    else ctx.html(`<svg class="dg-svg" viewBox="${SKYSHIP.viewBox}">${shipMarkup(SKYSHIP)}</svg>`, bob);

    bank("dg-bank--near", { bottom: -14, height: 34, dur: 28, fill: sky.cloud[0], shade: sky.shade, base: 120, bump: [50, 110] });
    for ( let i = 0; i < 4; i++ ) {
      const wisp = ctx.div("dg-wisp", scene);
      const dur = rng.range(9, 16);
      wisp.style.top = `${rng.range(10, 70)}%`;
      wisp.style.animationDuration = `${dur}s`;
      wisp.style.animationDelay = `${-rng() * dur}s`;
      wisp.style.setProperty("--w", `${rng.range(30, 60)}cqh`);
    }

    const veil = ctx.div("dg-veil");
    const { enter, exit } = ctx.timing;
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter * 0.8, easing: "ease-out" });
    ctx.tween(fly, [{ transform: "translate(-75cqw, 6cqh)" }, { transform: "translate(0, 0)" }], { duration: enter + 600, easing: "cubic-bezier(.2,.7,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      ctx.tween(fly, [null, { transform: "translate(90cqw, -10cqh)" }], { duration: exit, easing: "cubic-bezier(.6,0,.9,.6)" });
      ctx.tween(veil, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: exit, easing: "ease-in" });
    });
  }
};
