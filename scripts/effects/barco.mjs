/**
 * Barco navegando: um galeão balança nas ondas enquanto o mar corre em camadas.
 * Dia, pôr do sol, noite de lua ou tempestade com chuva e raios.
 */
import { TAU, makeRng, drawStars as stars } from "../art.mjs";
import { GALLEON, shipMarkup } from "./ships.mjs";
import { drawBolt, makeRain } from "./weather.mjs";

const SKIES = {
  dia: {
    label: "Dia claro", sky: ["#3f7fc7", "#9cc9ec", "#e4f1f8"], sea: ["#7fb0cf", "#4f8db5", "#336f99", "#225579"],
    foam: "#f2f8ff", orb: "#fff9e0", glow: "#fff2b0", orbAt: [76, 20], orbR: 6, hull: "#5a3519", sail: "#f1e8d0", window: "#2a170a", gulls: true
  },
  poente: {
    label: "Pôr do sol", sky: ["#2b1e4f", "#c4566b", "#ffb46b"], sea: ["#b06a6a", "#7d4a66", "#55344f", "#36223a"],
    foam: "#ffd8ae", orb: "#ffe3a3", glow: "#ff9a4a", orbAt: [70, 50], orbR: 10, hull: "#2a1810", sail: "#eabf95", window: "#ffcf6a", gulls: true
  },
  noite: {
    label: "Noite de lua", sky: ["#030714", "#0c1836", "#1c2f5c"], sea: ["#22385f", "#172b4e", "#10203d", "#09152a"],
    foam: "#a9c2f0", orb: "#f4f1e0", glow: "#9fbcff", orbAt: [74, 18], orbR: 5.5, hull: "#120c07", sail: "#56607a", window: "#ffcf6a", stars: true
  },
  tempestade: {
    label: "Tempestade", sky: ["#11161c", "#262f38", "#3e4953"], sea: ["#43535c", "#33434c", "#24333c", "#18242c"],
    foam: "#cdd8de", orb: null, hull: "#22160d", sail: "#8d877a", window: "#ffcf6a", storm: true
  }
};

const SKY_CHOICES = Object.fromEntries(Object.entries(SKIES).map(([k, v]) => [k, v.label]));

function wavePath(rng, amp, base = 60, W = 2000, H = 200) {
  const cycles = [2, 5, 11];
  const ph = cycles.map(() => rng() * TAU);
  const amps = [amp, amp * 0.42, amp * 0.16];
  let top = "";
  for ( let x = 0; x <= W; x += 8 ) {
    let y = base;
    for ( let k = 0; k < 3; k++ ) y -= amps[k] * Math.sin((TAU * cycles[k] * x) / 1000 + ph[k]);
    top += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return { fill: `${top}L${W} ${H}L0 ${H}Z`, crest: top };
}

export default {
  id: "barco",
  label: "Barco navegando",
  group: "Viagem",
  icon: "fa-solid fa-sailboat",
  hint: "Um galeão balançando no mar em camadas. Dia, pôr do sol, noite de lua ou tempestade com chuva e raios.",
  caption: "cinema",
  timing: { enter: 1500, exit: 1600 },
  defaults: { duracao: 9, titulo: "", subtitulo: "", posicao: "baixo" },
  fields: [
    { key: "ceu", type: "select", label: "Tempo", choices: SKY_CHOICES, default: "poente" },
    { key: "imagem", type: "image", label: "Imagem do barco (de lado, proa para a direita; opcional)", default: "" },
    { key: "tamanho", type: "number", label: "Tamanho do barco", min: 20, max: 80, step: 1, unit: "%", default: 46 },
    { key: "balanco", type: "number", label: "Balanço", min: 0, max: 2.5, step: 0.1, unit: "×", default: 1 },
    { key: "corVela", type: "color", optional: true, label: "Cor das velas", default: "", sample: o => (SKIES[o.ceu] ?? SKIES.poente).sail, hint: "Em automático, a cor combina com o tempo escolhido." },
    { key: "corBandeira", type: "color", label: "Cor das bandeiras", default: "#b3261e" }
  ],

  build(ctx, o) {
    const sky = SKIES[o.ceu] ?? SKIES.poente;
    const rng = makeRng(ctx.seed ^ 0xb0a7);
    const storm = !!sky.storm;
    const roll = o.balanco * (storm ? 2.4 : 1);
    ctx.vars({
      "--bt-sky0": sky.sky[0], "--bt-sky1": sky.sky[1], "--bt-sky2": sky.sky[2],
      "--bt-orb": sky.orb ?? "transparent", "--bt-glow": sky.glow ?? "transparent",
      "--bt-hull": sky.hull, "--bt-sail": o.corVela || sky.sail, "--bt-window": sky.window,
      "--bt-flag": o.corBandeira, "--bt-size": `${o.tamanho}cqh`, "--bt-roll": `${(2.4 * roll).toFixed(2)}deg`,
      "--bt-bob": `${(1.1 * Math.max(0.3, roll)).toFixed(2)}cqh`
    });
    ctx.root.classList.add(`bt-sky-${o.ceu}`);

    const scene = ctx.div("bt-scene");
    ctx.div("bt-sky", scene);
    if ( sky.stars ) {
      const sc = ctx.canvas("bt-stars", scene, { maxDpr: 1 });
      const r2 = rng.fork();
      sc.onResize = c => stars(c.g, c.w, c.h, r2.fork(), { count: 260, yMax: 0.55 });
      sc.onResize(sc);
    }
    if ( sky.orb ) {
      const orb = ctx.div("bt-orb", scene);
      orb.style.left = `${sky.orbAt[0]}%`;
      orb.style.top = `${sky.orbAt[1]}%`;
      orb.style.setProperty("--r", `${sky.orbR}cqh`);
    }
    for ( let i = 0; i < (storm ? 7 : 5); i++ ) {
      const c = ctx.div("bt-cloud", scene);
      const dur = rng.range(70, 140) / (storm ? 2.2 : 1);
      c.style.top = `${rng.range(storm ? -6 : 4, storm ? 26 : 34)}%`;
      c.style.setProperty("--w", `${rng.range(26, 50) * (storm ? 1.6 : 1)}cqh`);
      c.style.animationDuration = `${dur}s`;
      c.style.animationDelay = `${-rng() * dur}s`;
    }
    if ( sky.gulls ) {
      for ( let i = 0; i < 3; i++ ) {
        const gwrap = ctx.div("bt-gull", scene);
        const dur = rng.range(26, 40);
        gwrap.style.top = `${rng.range(14, 34)}%`;
        gwrap.style.animationDuration = `${dur}s`;
        gwrap.style.animationDelay = `${-rng() * dur}s`;
        ctx.html("<svg viewBox='0 0 30 12' class='bt-gull-svg'><path d='M1 8 Q8 0 15 8 Q22 0 29 8' fill='none' stroke-width='2.2' stroke-linecap='round'/></svg>", gwrap);
      }
    }

    const sea = ctx.div("bt-sea", scene);
    sea.style.background = sky.sea[0];
    const layers = [
      { bottom: 30, height: 14, amp: 5, dur: 70, color: sky.sea[0], bob: 3.9 },
      { bottom: 21, height: 16, amp: 9, dur: 44, color: sky.sea[1], bob: 3.3 }
    ];
    const front = [
      { bottom: 9, height: 22, amp: 14, dur: 26, color: sky.sea[2], bob: 2.9 },
      { bottom: -7, height: 23, amp: 18, dur: 16, color: sky.sea[3], bob: 2.4 }
    ];
    const addWave = (L, i) => {
      const wv = ctx.div("bt-wave", scene);
      wv.style.bottom = `${L.bottom}%`;
      wv.style.height = `${L.height}%`;
      wv.style.animationDuration = `${L.dur / (storm ? 1.8 : 1)}s`;
      const inner = ctx.div("bt-wave-in", wv);
      inner.style.animationDuration = `${L.bob}s`;
      inner.style.animationDelay = `${-i * 0.7}s`;
      const { fill, crest } = wavePath(rng, L.amp * (storm ? 1.7 : 1));
      ctx.html(`<svg viewBox="0 0 2000 200" preserveAspectRatio="none"><path d="${fill}" fill="${L.color}"/><path d="${crest}" fill="none" stroke="${sky.foam}" stroke-opacity="${storm ? 0.55 : 0.35}" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg>`, inner);
    };
    layers.forEach(addWave);

    const ship = ctx.div("bt-ship", scene);
    const bob = ctx.div("bt-bob", ship);
    const rollEl = ctx.div("bt-rolling", bob);
    if ( o.imagem ) ctx.img(o.imagem, "bt-img", rollEl);
    else ctx.html(`<svg class="bt-svg" viewBox="${GALLEON.viewBox}">${shipMarkup(GALLEON)}</svg>`, rollEl);
    ctx.div("bt-wake", ship);
    front.forEach((L, i) => addWave(L, i + 2));

    if ( sky.orb ) {
      const glint = ctx.div("bt-glint", scene);
      glint.style.left = `${sky.orbAt[0]}%`;
    }

    if ( storm ) {
      const rain = makeRain(rng.fork(), 520);
      const cv = ctx.canvas("bt-rain", scene, { res: 0.8 });
      const bolt = ctx.canvas("bt-bolt", scene, { res: 0.8 });
      const flash = ctx.div("bt-flash", scene);
      const r3 = rng.fork();
      let next = r3.range(1200, 2600);
      let boltLife = 0;
      ctx.frame(({ dt }) => {
        cv.g.clearRect(0, 0, cv.w, cv.h);
        rain.draw(cv.g, cv.w, cv.h, dt, { intensity: 1.3, wind: 0.35, color: "#c4d3de", alpha: 0.45 });
        next -= dt;
        if ( next <= 0 ) {
          next = r3.range(3200, 6800);
          boltLife = 1;
          bolt.g.clearRect(0, 0, bolt.w, bolt.h);
          drawBolt(bolt.g, r3, bolt.w * r3.range(0.55, 0.92), -10, bolt.h * r3.range(0.42, 0.56), { width: 2.6 });
          flash.animate([{ opacity: 0 }, { opacity: 0.55 }, { opacity: 0.1 }, { opacity: 0.4 }, { opacity: 0 }], { duration: 650, easing: "ease-out" });
        }
        if ( boltLife > 0 ) {
          boltLife -= dt / 450;
          bolt.el.style.opacity = String(Math.max(0, boltLife));
        }
      });
    }

    const veil = ctx.div("bt-veil");
    const { enter, exit } = ctx.timing;
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter, easing: "ease-out" });
    ctx.tween(scene, [{ transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: enter + 1500, easing: "cubic-bezier(.2,.6,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase === "out" ) ctx.tween(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: exit * 0.8, easing: "ease-in" });
    });
  }
};
