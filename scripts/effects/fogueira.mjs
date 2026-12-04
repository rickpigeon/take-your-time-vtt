/**
 * Fogueira de acampamento: noite estrelada, barraca, o grupo sentado em volta e o fogo
 * estalando com fagulhas subindo.
 */
import { drawStars, makeRng, pinesPath, ridgePath, uid } from "../art.mjs";
import { makeFire, makeSnow } from "./weather.mjs";

const PLACES = {
  floresta: "Floresta",
  neve: "Neve (com neve caindo)",
  deserto: "Deserto",
  montanha: "Montanha"
};

const FLAMES = {
  natural: { label: "Natural", colors: ["#fff6c2", "#ffc94a", "#ff7b1c", "#c82a0a"], glow: "#ff8a2a" },
  arcana: { label: "Arcana (azul)", colors: ["#f2fbff", "#8fe0ff", "#2f8cff", "#1b2fb0"], glow: "#4aa8ff" },
  feerica: { label: "Feérica (verde)", colors: ["#f4fff0", "#a8ff9c", "#3fd67a", "#0f7a4a"], glow: "#56e38c" },
  sombria: { label: "Sombria (roxa)", colors: ["#fbefff", "#e19cff", "#9a3cff", "#4a1490"], glow: "#b25cff" }
};

const FIGURE = "M30 120 L33 74 Q28 46 44 30 Q48 10 64 12 Q80 18 76 40 Q86 58 82 92 Q96 92 100 106 L100 120 Z";

export default {
  id: "fogueira",
  label: "Fogueira de acampamento",
  group: "Descanso e tempo",
  icon: "fa-solid fa-fire",
  hint: "Noite estrelada, a barraca, o grupo sentado em volta e o fogo estalando. Ótima para descanso longo.",
  caption: "cinema",
  timing: { enter: 2000, exit: 2000 },
  defaults: { duracao: 10, titulo: "Descanso longo", subtitulo: "", posicao: "topo", corTexto: "#ffe9c7" },
  fields: [
    { key: "lugar", type: "select", label: "Lugar", choices: PLACES, default: "floresta" },
    { key: "chama", type: "select", label: "Fogo", choices: Object.fromEntries(Object.entries(FLAMES).map(([k, v]) => [k, v.label])), default: "natural" },
    { key: "figuras", type: "number", label: "Pessoas em volta do fogo", min: 0, max: 5, step: 1, default: 3 },
    { key: "barraca", type: "boolean", label: "Barraca", default: true },
    { key: "lua", type: "boolean", label: "Lua", default: true },
    { key: "tamanhoFogo", type: "number", label: "Tamanho do fogo", min: 0.5, max: 2, step: 0.1, unit: "×", default: 1 }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0xf1e0);
    const flame = FLAMES[o.chama] ?? FLAMES.natural;
    const place = o.lugar;
    const id = uid("fg");
    ctx.vars({ "--fg-glow": flame.glow });
    ctx.root.classList.add(`fg-${place}`);
    const scene = ctx.div("fg-scene");
    ctx.div("fg-sky", scene);
    const st = ctx.canvas("fg-stars", scene, { maxDpr: 1 });
    const rs = rng.fork();
    st.onResize = c => drawStars(c.g, c.w, c.h, rs.fork(), { count: place === "deserto" ? 520 : 320, yMax: 0.62 });
    st.onResize(st);
    if ( o.lua ) ctx.div("fg-moon", scene);

    /* horizonte, árvores e chão (SVG 1600 x 900, cortado para cobrir) */
    const pal = {
      floresta: { far: "#0d1526", near: "#070b15", ground: ["#120d0a", "#060405"] },
      neve: { far: "#24324d", near: "#1a243a", ground: ["#3c4a66", "#141b2b"] },
      deserto: { far: "#2a1d2c", near: "#1a1220", ground: ["#2b1c18", "#0d0807"] },
      montanha: { far: "#1d2238", near: "#0e1120", ground: ["#16120f", "#060506"] }
    }[place];
    let land = "";
    if ( place === "deserto" ) {
      land += `<path d="${ridgePath(rng, { yMid: 560, amp: 40, steps: 7 })}" fill="${pal.far}"/>`;
      land += `<path d="${ridgePath(rng, { yMid: 610, amp: 30, steps: 5 })}" fill="${pal.near}"/>`;
    }
    else if ( place === "montanha" ) {
      land += `<path d="${ridgePath(rng, { yMid: 420, amp: 110, steps: 9, sharp: true })}" fill="#151a2e"/>`;
      land += `<path d="${ridgePath(rng, { yMid: 520, amp: 60, steps: 8, sharp: true })}" fill="${pal.far}"/>`;
      land += `<path d="${pinesPath(rng, { yBase: 640, hMin: 40, hMax: 90, gap: 26 })}" fill="${pal.near}"/>`;
    }
    else {
      land += `<path d="${pinesPath(rng, { yBase: 600, hMin: 70, hMax: 150, gap: 20 })}" fill="${pal.far}"/>`;
      land += `<path d="${pinesPath(rng, { yBase: 650, hMin: 90, hMax: 220, gap: 34 })}" fill="${pal.near}"/>`;
    }
    land += `<rect x="-10" y="${place === "deserto" ? 600 : 636}" width="1620" height="320" fill="url(#${id}G)"/>`;
    ctx.html(`<svg class="fg-land" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="${id}G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.ground[0]}"/><stop offset="1" stop-color="${pal.ground[1]}"/></linearGradient></defs>${land}</svg>`, scene);

    ctx.div("fg-glow", scene);
    const camp = ctx.div("fg-camp", scene);
    if ( o.barraca ) {
      ctx.html(`<svg class="fg-tent" viewBox="0 0 220 150"><defs><linearGradient id="${id}T" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a120c"/><stop offset=".55" stop-color="#4a2e18"/><stop offset="1" style="stop-color:var(--fg-glow)" stop-opacity=".9"/></linearGradient></defs>
        <path d="M4 150 L110 12 L216 150 Z" fill="url(#${id}T)"/><path class="fg-tent-lit" d="M110 12 L150 150 L216 150 Z" style="fill:var(--fg-glow)"/>
        <path d="M110 48 L84 150 H140 Z" fill="#0c0705"/><path d="M110 48 L140 150 L160 150 Z" fill="#6b4422" opacity=".8"/>
        <path d="M110 12 V2" stroke="#2a1a0f" stroke-width="4"/><path d="M110 14 L-10 150 M110 14 L230 150" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/></svg>`, camp);
    }
    const n = Math.round(o.figuras);
    ctx.html(`<svg class="fg-defs" width="0" height="0"><defs><linearGradient id="${id}F" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050302"/><stop offset=".62" stop-color="#110a06"/><stop offset=".86" stop-color="#3a2010"/><stop offset="1" style="stop-color:var(--fg-glow)"/></linearGradient></defs></svg>`, camp);
    const seats = [
      { x: 31, flip: false, s: 1 }, { x: 69, flip: true, s: 1 }, { x: 22, flip: false, s: 0.86 },
      { x: 78, flip: true, s: 0.88 }, { x: 59, flip: true, s: 0.7 }
    ];
    for ( let i = 0; i < n; i++ ) {
      const seat = seats[i];
      const fig = ctx.html(`<svg class="fg-figure" viewBox="0 0 100 120"><path d="${FIGURE}" fill="url(#${id}F)"/></svg>`, camp);
      fig.style.left = `${seat.x}%`;
      fig.style.setProperty("--s", seat.s);
      if ( seat.flip ) fig.classList.add("is-flipped");
      if ( i === 4 ) fig.classList.add("is-back");
    }
    ctx.html(`<svg class="fg-logs" viewBox="0 0 200 70">
      <g fill="#2a2420">${[20, 48, 80, 112, 144, 172].map((x, i) => `<ellipse cx="${x}" cy="${54 + (i % 2) * 6}" rx="16" ry="9"/>`).join("")}</g>
      <path d="M40 52 L160 30" stroke="#3a2414" stroke-width="16" stroke-linecap="round"/><path d="M40 30 L160 54" stroke="#4a2e18" stroke-width="15" stroke-linecap="round"/>
      <path d="M60 46 L140 40" stroke="#1d120a" stroke-width="12" stroke-linecap="round"/>
      <path d="M40 30 L160 54" style="stroke:var(--fg-glow)" stroke-width="3" stroke-linecap="round" opacity=".55"/></svg>`, camp);

    const fireCv = ctx.canvas("fg-fire", scene, { res: 0.9 });
    const fire = makeFire(rng.fork(), { colors: flame.colors });
    const snow = place === "neve" ? makeSnow(rng.fork(), 380) : null;
    const snowCv = snow ? ctx.canvas("fg-snow", scene, { res: 0.8 }) : null;
    ctx.div("fg-vignette", scene);

    ctx.frame(({ dt, t, level }) => {
      const { g, w, h } = fireCv;
      g.clearRect(0, 0, w, h);
      const size = h * 0.135 * o.tamanhoFogo;
      fire.draw(g, w / 2, h * 0.8, size, dt, t, Math.max(0.2, level));
      const flick = 0.82 + fire.noise(t / 160) * 0.3;
      ctx.root.style.setProperty("--fg-flick", flick.toFixed(3));
      if ( snow ) {
        snowCv.g.clearRect(0, 0, snowCv.w, snowCv.h);
        snow.draw(snowCv.g, snowCv.w, snowCv.h, dt, { intensity: 0.9, wind: 0.12, t });
      }
    });

    const veil = ctx.div("fg-veil");
    const { enter, exit } = ctx.timing;
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter, easing: "ease-out" });
    ctx.tween(scene, [{ transform: "scale(1.12) translateY(2cqh)" }, { transform: "scale(1)" }], { duration: enter + 2500, easing: "cubic-bezier(.2,.6,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase === "out" ) ctx.tween(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: exit * 0.75, easing: "ease-in" });
    });
  }
};
