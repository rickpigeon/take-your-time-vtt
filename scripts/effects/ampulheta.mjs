/**
 * Ampulheta ou relógio: a areia escorre (ou os ponteiros correm) no ritmo da espera,
 * com engrenagens girando no fundo.
 */
import { TAU, clamp, easeInOut, lerp, makeRng, uid } from "../art.mjs";

const FRAMES = {
  madeira: { label: "Madeira", a: "#3a2010", b: "#8a5a2c", c: "#c48f52" },
  ouro: { label: "Ouro", a: "#5a3a0a", b: "#c9a13b", c: "#f6dc8a" },
  prata: { label: "Prata", a: "#3a4048", b: "#9aa4b0", c: "#eef2f6" },
  osso: { label: "Osso e ébano", a: "#0c0a08", b: "#cfc4a8", c: "#f4efe0" }
};

const BACKS = { noite: "Noite azul", vela: "Luz de vela", arcano: "Arcano (roxo)", escuro: "Só escuro" };

function gearPath(teeth, r, depth) {
  let d = "";
  const n = teeth * 2;
  for ( let i = 0; i <= n; i++ ) {
    const a0 = (i / n) * TAU;
    const rr = i % 2 ? r - depth : r;
    const a1 = ((i + 0.5) / n) * TAU;
    d += `${i ? "L" : "M"}${(Math.cos(a0) * rr).toFixed(1)} ${(Math.sin(a0) * rr).toFixed(1)}L${(Math.cos(a1) * rr).toFixed(1)} ${(Math.sin(a1) * rr).toFixed(1)}`;
  }
  return `${d}Z M${r * 0.35} 0A${r * 0.35} ${r * 0.35} 0 1 0 ${-r * 0.35} 0A${r * 0.35} ${r * 0.35} 0 1 0 ${r * 0.35} 0Z`;
}

export default {
  id: "ampulheta",
  label: "Ampulheta e relógio",
  group: "Descanso e tempo",
  icon: "fa-solid fa-hourglass-half",
  hint: "A areia escorre ou os ponteiros correm durante a espera. Com \"até eu encerrar\", a ampulheta vira sozinha.",
  caption: "cinema",
  timing: { enter: 1200, exit: 1200 },
  defaults: { duracao: 8, titulo: "", subtitulo: "Algumas horas depois", posicao: "baixo" },
  fields: [
    { key: "modelo", type: "select", label: "O que aparece", choices: { ampulheta: "Ampulheta", relogio: "Relógio" }, default: "ampulheta" },
    { key: "moldura", type: "select", label: "Material", choices: Object.fromEntries(Object.entries(FRAMES).map(([k, v]) => [k, v.label])), default: "madeira" },
    { key: "corAreia", type: "color", label: "Cor da areia", default: "#e9c070" },
    { key: "horas", type: "number", label: "Horas que passam no relógio", min: 1, max: 24, step: 1, default: 8 },
    { key: "fundo", type: "select", label: "Fundo", choices: BACKS, default: "noite" },
    { key: "engrenagens", type: "boolean", label: "Engrenagens girando no fundo", default: true }
  ],

  build(ctx, o) {
    const fr = FRAMES[o.moldura] ?? FRAMES.madeira;
    const rng = makeRng(ctx.seed ^ 0xa3b0);
    ctx.vars({ "--ah-a": fr.a, "--ah-b": fr.b, "--ah-c": fr.c, "--ah-sand": o.corAreia });
    ctx.root.classList.add(`ah-${o.fundo}`);
    const scene = ctx.div("ah-scene");
    ctx.div("ah-back", scene);
    if ( o.engrenagens ) {
      const gears = ctx.div("ah-gears", scene);
      const specs = [[18, 30, 22, 26, 60], [12, 76, 70, 16, -40], [24, 84, 16, 34, 90], [10, 12, 78, 12, -30], [16, 58, 92, 22, 70]];
      for ( const [teeth, x, y, size, dur] of specs ) {
        const gsvg = ctx.html(`<svg class="ah-gear" viewBox="-100 -100 200 200"><path d="${gearPath(teeth, 92, 12)}" fill-rule="evenodd"/></svg>`, gears);
        gsvg.style.left = `${x}%`;
        gsvg.style.top = `${y}%`;
        gsvg.style.width = `${size * 2}cqh`;
        gsvg.style.animationDuration = `${Math.abs(dur)}s`;
        if ( dur < 0 ) gsvg.style.animationDirection = "reverse";
      }
    }
    for ( let i = 0; i < 26; i++ ) {
      const m = ctx.div("ah-mote", scene);
      m.style.left = `${rng.range(0, 100)}%`;
      m.style.top = `${rng.range(0, 100)}%`;
      m.style.animationDuration = `${rng.range(7, 14)}s`;
      m.style.animationDelay = `${-rng.range(0, 14)}s`;
    }
    const stage = ctx.div("ah-stage", scene);
    const api = o.modelo === "relogio" ? buildClock(ctx, stage, o, rng) : buildGlass(ctx, stage);

    const { enter, exit, hold, infinite } = ctx.timing;
    let holdStart = null;
    ctx.onPhase(phase => {
      if ( phase === "hold" ) holdStart = performance.now();
      if ( phase === "out" ) ctx.tween(stage, [null, { opacity: 0, transform: "scale(0.94)" }], { duration: exit * 0.8, easing: "ease-in" });
    });
    ctx.tween(stage, [{ opacity: 0, transform: "scale(0.85) translateY(4cqh)" }, { opacity: 1, transform: "scale(1)" }], { duration: enter, easing: "cubic-bezier(.2,.7,.3,1)" });
    scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.min(600, enter), fill: "both" });
    ctx.onPhase(phase => {
      if ( phase === "out" ) scene.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: exit, fill: "forwards" });
    });
    ctx.frame(({ now, t, dt }) => {
      const el = holdStart === null ? 0 : now - holdStart;
      api.update(el, infinite || !Number.isFinite(hold) ? null : hold, t, dt);
    });
  }
};

/* ---------- ampulheta ---------- */
function buildGlass(ctx, stage) {
  const id = uid("ah");
  const glass = "M52 30 C52 112 95 128 95 160 C95 192 52 208 52 290 L148 290 C148 208 105 192 105 160 C105 128 148 112 148 30 Z";
  const svg = ctx.html(`<svg class="ah-glass" viewBox="0 0 200 320">
    <defs>
      <clipPath id="${id}c"><path d="${glass}"/></clipPath>
      <linearGradient id="${id}w" x1="0" x2="1"><stop offset="0" style="stop-color: var(--ah-a)"/><stop offset=".45" style="stop-color: var(--ah-c)"/><stop offset="1" style="stop-color: var(--ah-a)"/></linearGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: color-mix(in srgb, var(--ah-sand) 75%, #fff)"/><stop offset="1" style="stop-color: var(--ah-sand)"/></linearGradient>
    </defs>
    <g class="ah-flip">
      <path d="${glass}" fill="rgba(190,220,255,.07)"/>
      <g clip-path="url(#${id}c)">
        <rect class="ah-top" x="40" y="60" width="120" height="100" fill="url(#${id}s)"/>
        <path class="ah-dip" d="M80 60 Q100 74 120 60 Z" fill="rgba(0,0,0,.18)"/>
        <path class="ah-mound" d="M40 290 L160 290 L160 290 Q100 290 40 290 Z" fill="url(#${id}s)"/>
        <rect class="ah-stream" x="98.8" y="158" width="2.4" height="130" fill="var(--ah-sand)"/>
        <g class="ah-grains"></g>
      </g>
      <path d="${glass}" fill="none" stroke="rgba(230,245,255,.55)" stroke-width="2"/>
      <path d="M62 44 C62 100 88 122 90 146" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="4" stroke-linecap="round"/>
      <path d="M62 276 C62 220 84 200 90 184" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="3" stroke-linecap="round"/>
      <rect x="18" y="8" width="164" height="22" rx="7" fill="url(#${id}w)"/><rect x="18" y="290" width="164" height="22" rx="7" fill="url(#${id}w)"/>
      <rect x="26" y="26" width="9" height="268" rx="4" fill="url(#${id}w)"/><rect x="165" y="26" width="9" height="268" rx="4" fill="url(#${id}w)"/>
      <circle cx="30.5" cy="19" r="5" fill="var(--ah-c)"/><circle cx="169.5" cy="19" r="5" fill="var(--ah-c)"/><circle cx="30.5" cy="301" r="5" fill="var(--ah-c)"/><circle cx="169.5" cy="301" r="5" fill="var(--ah-c)"/>
    </g></svg>`, stage);
  const flip = svg.querySelector(".ah-flip");
  const top = svg.querySelector(".ah-top");
  const dip = svg.querySelector(".ah-dip");
  const mound = svg.querySelector(".ah-mound");
  const stream = svg.querySelector(".ah-stream");
  const grainsG = svg.querySelector(".ah-grains");
  const NS = "http://www.w3.org/2000/svg";
  const grains = Array.from({ length: 10 }, (_, i) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("r", "1.6");
    c.setAttribute("fill", "var(--ah-sand)");
    grainsG.append(c);
    return { c, ph: i / 10 };
  });
  const CYCLE = 8000;
  const TURN = 1100;
  return {
    update(el, hold, t) {
      let p;
      let rot = 0;
      if ( hold === null ) {
        const c = el % (CYCLE + TURN);
        p = c < CYCLE ? c / CYCLE : 1;
        if ( c >= CYCLE ) rot = easeInOut((c - CYCLE) / TURN) * 180;
      }
      else p = clamp(el / Math.max(1, hold * 0.95));
      const yTop = lerp(62, 159, p);
      top.setAttribute("y", yTop.toFixed(1));
      top.setAttribute("height", Math.max(0, 160 - yTop).toFixed(1));
      dip.setAttribute("d", `M${100 - 22 * (1 - p)} ${yTop} Q100 ${yTop + 14 * (1 - p * 0.6)} ${100 + 22 * (1 - p)} ${yTop} Z`);
      dip.style.opacity = p > 0.97 ? "0" : "1";
      const hb = lerp(0, 100, p);
      const yb = 290 - hb;
      mound.setAttribute("d", `M40 290 L160 290 L160 ${(290 - hb * 0.55).toFixed(1)} Q100 ${(yb - hb * 0.5).toFixed(1)} 40 ${(290 - hb * 0.55).toFixed(1)} Z`);
      const flowing = p > 0 && p < 0.995 && rot === 0;
      stream.style.opacity = flowing ? "1" : "0";
      stream.setAttribute("height", Math.max(0, (yb - hb * 0.25) - 158).toFixed(1));
      for ( const g of grains ) {
        const k = ((t / 700) + g.ph) % 1;
        g.c.setAttribute("cx", (100 + Math.sin(k * 40 + g.ph * 9) * 2.4).toFixed(1));
        g.c.setAttribute("cy", lerp(162, yb - hb * 0.3, k).toFixed(1));
        g.c.style.opacity = flowing ? String(0.8 * (1 - k)) : "0";
      }
      flip.setAttribute("transform", rot ? `rotate(${rot.toFixed(1)} 100 160)` : "");
    }
  };
}

/* ---------- relógio ---------- */
function buildClock(ctx, stage, o, rng) {
  const numerals = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  let marks = "";
  for ( let i = 0; i < 60; i++ ) {
    const a = (i / 60) * TAU;
    const r0 = i % 5 ? 112 : 106;
    marks += `<line x1="${(150 + Math.sin(a) * r0).toFixed(1)}" y1="${(150 - Math.cos(a) * r0).toFixed(1)}" x2="${(150 + Math.sin(a) * 118).toFixed(1)}" y2="${(150 - Math.cos(a) * 118).toFixed(1)}" stroke="#2a1a0c" stroke-width="${i % 5 ? 1 : 2.6}"/>`;
  }
  const nums = numerals.map((s, i) => {
    const a = (i / 12) * TAU;
    return `<text x="${(150 + Math.sin(a) * 88).toFixed(1)}" y="${(150 - Math.cos(a) * 88 + 7).toFixed(1)}" text-anchor="middle" font-size="20" font-family="Georgia, serif" fill="#2a1a0c">${s}</text>`;
  }).join("");
  const svg = ctx.html(`<svg class="ah-clock" viewBox="0 0 300 300">
    <circle cx="150" cy="150" r="146" fill="var(--ah-a)"/><circle cx="150" cy="150" r="140" fill="none" stroke="var(--ah-c)" stroke-width="6"/>
    <circle cx="150" cy="150" r="130" fill="var(--ah-b)"/><circle cx="150" cy="150" r="124" fill="#f3ead6"/>
    <circle cx="150" cy="150" r="124" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="6"/>
    ${marks}${nums}
    <circle cx="150" cy="205" r="20" fill="none" stroke="#2a1a0c" stroke-width="1.2"/><line class="ah-sec" x1="150" y1="205" x2="150" y2="189" stroke="#8a1a12" stroke-width="1.6"/>
    <path class="ah-hour" d="M146 162 L148 92 L150 84 L152 92 L154 162 Z" fill="#1a1008"/>
    <path class="ah-min" d="M147.5 166 L149 50 L150 40 L151 50 L152.5 166 Z" fill="#1a1008"/>
    <circle cx="150" cy="150" r="7" fill="var(--ah-c)" stroke="#1a1008" stroke-width="2"/>
    <ellipse cx="110" cy="90" rx="80" ry="40" fill="rgba(255,255,255,.12)" transform="rotate(-30 110 90)"/>
  </svg>`, stage);
  const hourH = svg.querySelector(".ah-hour");
  const minH = svg.querySelector(".ah-min");
  const sec = svg.querySelector(".ah-sec");
  const start = rng.range(0, 12);
  return {
    update(el, hold, t) {
      const hours = hold === null ? (el / 8000) * o.horas : clamp(el / Math.max(1, hold * 0.95)) * o.horas;
      const h = start + (hold === null ? hours : easeInOut(hours / o.horas) * o.horas);
      hourH.setAttribute("transform", `rotate(${((h / 12) * 360).toFixed(2)} 150 150)`);
      minH.setAttribute("transform", `rotate(${((h % 1) * 360).toFixed(2)} 150 150)`);
      sec.setAttribute("transform", `rotate(${((t / 1000) * 360 % 360).toFixed(1)} 150 205)`);
    }
  };
}
