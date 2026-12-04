/**
 * Clima: tempestade com raios, chuva, nevasca ou tempestade de areia tomando a tela inteira.
 */
import { clamp, drawStars, makeRng, ridgePath, smooth, uid } from "../art.mjs";
import { drawBolt, makeRain, makeSand, makeSnow } from "./weather.mjs";

const KINDS = {
  tempestade: {
    label: "Tempestade com raios", sky: ["#07090d", "#151b23", "#26303b"], hills: ["#0c1015", "#06080b"],
    fog: "#3a4654", particle: "#b9c8d6", rain: true, bolts: true
  },
  chuva: {
    label: "Chuva", sky: ["#10161e", "#26313d", "#3d4b59"], hills: ["#151c24", "#0b1016"],
    fog: "#55636f", particle: "#c4d2de", rain: true
  },
  nevasca: {
    label: "Nevasca", sky: ["#1a2232", "#4a5872", "#8796ad"], hills: ["#5f6d84", "#3c475a"],
    fog: "#c9d3e2", particle: "#ffffff", snow: true
  },
  areia: {
    label: "Tempestade de areia", sky: ["#3b2414", "#8a5a2c", "#c89357"], hills: ["#6e4522", "#4a2d15"],
    fog: "#d7a565", particle: "#f0c98c", sand: true
  },
  estrelada: {
    label: "Noite calma (estrelas cadentes)", sky: ["#01030a", "#081232", "#1b2a54"], hills: ["#070b16", "#03050b"],
    fog: "#25365e", particle: "#ffffff", meteors: true
  }
};

export default {
  id: "clima",
  label: "Clima",
  group: "Ambiente",
  icon: "fa-solid fa-cloud-bolt",
  hint: "Tempestade com raios, chuva, nevasca, areia ou uma noite de estrelas cadentes. Use como pausa, viagem ou passagem de tempo.",
  caption: "cinema",
  timing: { enter: 1600, exit: 1600 },
  defaults: { duracao: 8, titulo: "", subtitulo: "", posicao: "centro" },
  fields: [
    { key: "tipo", type: "select", label: "Tempo", choices: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), default: "tempestade" },
    { key: "intensidade", type: "number", label: "Intensidade", min: 0.3, max: 1.6, step: 0.1, unit: "×", default: 1 },
    { key: "vento", type: "number", label: "Vento", min: -1, max: 1, step: 0.05, default: 0.3, hint: "Negativo sopra para a esquerda." },
    { key: "raios", type: "boolean", label: "Raios (tempestade e chuva)", default: true },
    { key: "gotas", type: "boolean", label: "Gotas escorrendo na tela (chuva)", default: true },
    { key: "paisagem", type: "boolean", label: "Morros no horizonte", default: true }
  ],

  build(ctx, o) {
    const kind = KINDS[o.tipo] ?? KINDS.tempestade;
    const rng = makeRng(ctx.seed ^ 0xc11a);
    ctx.vars({ "--cl-sky0": kind.sky[0], "--cl-sky1": kind.sky[1], "--cl-sky2": kind.sky[2], "--cl-fog": kind.fog });
    ctx.root.classList.add(`cl-${o.tipo}`);
    const scene = ctx.div("cl-scene");
    ctx.div("cl-sky", scene);
    if ( kind.meteors ) {
      const st = ctx.canvas("cl-stars", scene, { maxDpr: 1 });
      const rs = rng.fork();
      st.onResize = c => drawStars(c.g, c.w, c.h, rs.fork(), { count: 520, yMax: 0.8 });
      st.onResize(st);
    }
    if ( o.paisagem ) {
      const id = uid("cl");
      const far = ridgePath(rng, { yMid: 640, amp: 70, steps: 10 });
      const near = ridgePath(rng, { yMid: 730, amp: 50, steps: 7 });
      ctx.html(`<svg class="cl-hills" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${kind.hills[1]}"/><stop offset="1" stop-color="#000"/></linearGradient></defs><path d="${far}" fill="${kind.hills[0]}" opacity=".85"/><path d="${near}" fill="url(#${id})"/></svg>`, scene);
    }
    const bands = [];
    for ( let i = 0; i < 3; i++ ) {
      const b = ctx.div("cl-band", scene);
      b.style.top = `${30 + i * 18}%`;
      b.style.animationDuration = `${rng.range(30, 60) / (0.5 + Math.abs(o.vento))}s`;
      b.style.animationDirection = o.vento < 0 ? "reverse" : "normal";
      bands.push(b);
    }
    const flash = ctx.div("cl-flash", scene);
    const bolt = ctx.canvas("cl-bolt", scene, { res: 0.8 });
    const fx = ctx.canvas("cl-fx", scene, { res: 0.85 });
    const drops = o.gotas && kind.rain ? ctx.canvas("cl-drops", scene, { res: 0.7 }) : null;
    ctx.div("cl-vignette", scene);

    const rain = kind.rain ? makeRain(rng.fork(), 900) : null;
    const snow = kind.snow ? makeSnow(rng.fork(), 900) : null;
    const sand = kind.sand ? makeSand(rng.fork(), 900) : null;
    const r3 = rng.fork();
    const bolts = (kind.bolts || (kind.rain && o.raios)) && o.raios;
    let nextBolt = r3.range(900, 2000);
    let boltLife = 0;
    const meteors = [];
    let nextMeteor = 600;
    const lens = [];

    ctx.frame(({ dt, t, level }) => {
      const { g, w, h } = fx;
      g.clearRect(0, 0, w, h);
      const k = o.intensidade * (0.25 + 0.75 * smooth(level));
      if ( rain ) {
        rain.draw(g, w, h, dt, { intensity: k, wind: o.vento, color: kind.particle, alpha: 0.5 });
      }
      if ( snow ) snow.draw(g, w, h, dt, { intensity: k, wind: o.vento * 1.5 + 0.05, color: kind.particle, t });
      if ( sand ) sand.draw(g, w, h, dt, { intensity: k, color: kind.particle, t });
      if ( kind.meteors ) {
        nextMeteor -= dt;
        if ( nextMeteor <= 0 ) {
          nextMeteor = r3.range(500, 1800) / o.intensidade;
          meteors.push({ x: r3.range(0.1, 1.1), y: r3.range(-0.05, 0.35), life: 0, len: r3.range(0.08, 0.2), sp: r3.range(0.9, 1.5) });
        }
        g.lineCap = "round";
        for ( let i = meteors.length - 1; i >= 0; i-- ) {
          const m = meteors[i];
          m.life += dt / 900 * m.sp;
          if ( m.life >= 1 ) {
            meteors.splice(i, 1);
            continue;
          }
          const x = (m.x - m.life * 0.35) * w;
          const y = (m.y + m.life * 0.22) * h;
          const grad = g.createLinearGradient(x, y, x + m.len * w, y - m.len * w * 0.63);
          grad.addColorStop(0, `rgba(255,255,255,${(1 - m.life) * level})`);
          grad.addColorStop(1, "rgba(160,190,255,0)");
          g.strokeStyle = grad;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + m.len * w, y - m.len * w * 0.63);
          g.stroke();
        }
      }
      if ( bolts ) {
        nextBolt -= dt;
        if ( nextBolt <= 0 && level > 0.4 ) {
          nextBolt = r3.range(2200, 5200) / o.intensidade;
          boltLife = 1;
          bolt.g.clearRect(0, 0, bolt.w, bolt.h);
          drawBolt(bolt.g, r3, bolt.w * r3.range(0.12, 0.88), -10, bolt.h * r3.range(0.55, 0.75), { width: 3 });
          flash.animate([{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0.12 }, { opacity: 0.5 }, { opacity: 0 }], { duration: 700, easing: "ease-out" });
        }
        if ( boltLife > 0 ) {
          boltLife -= dt / 500;
          bolt.el.style.opacity = String(Math.max(0, boltLife));
        }
      }
      if ( drops ) drawLens(drops, lens, r3, dt, level * clamp(o.intensidade, 0.3, 1.4));
    });

    const veil = ctx.div("cl-veil");
    const { enter, exit } = ctx.timing;
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter, easing: "ease-out" });
    ctx.tween(scene, [{ transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: enter + 2000, easing: "cubic-bezier(.2,.6,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase === "out" ) ctx.tween(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: exit * 0.8, easing: "ease-in" });
    });
  }
};

/** Gotas grossas que pousam na "lente" e escorrem. */
function drawLens(c, lens, rng, dt, k) {
  const { g, w, h } = c;
  g.clearRect(0, 0, w, h);
  if ( lens.length < 70 * k && rng() < 0.25 * k ) {
    lens.push({ x: rng() * w, y: rng() * h * 0.9, r: rng.range(2, 6) * (h / 720), v: 0, life: 0, slide: rng() < 0.35 });
  }
  for ( let i = lens.length - 1; i >= 0; i-- ) {
    const d = lens[i];
    d.life += dt / 6000;
    if ( d.slide ) {
      d.v = Math.min(d.v + dt * 0.0004, 0.35);
      d.y += d.v * dt * 0.2;
    }
    if ( d.life >= 1 || d.y > h + 10 ) {
      lens.splice(i, 1);
      continue;
    }
    const a = Math.min(1, d.life * 8, (1 - d.life) * 3) * 0.55;
    const grad = g.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.4, 0, d.x, d.y, d.r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.5, `rgba(200,220,235,${a * 0.35})`);
    grad.addColorStop(1, `rgba(20,30,40,${a * 0.5})`);
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(d.x, d.y, d.r, d.r * 1.15, 0, 0, Math.PI * 2);
    g.fill();
    if ( d.slide && d.v > 0.05 ) {
      g.strokeStyle = `rgba(210,225,240,${a * 0.35})`;
      g.lineWidth = d.r * 0.6;
      g.beginPath();
      g.moveTo(d.x, d.y - d.r);
      g.lineTo(d.x, d.y - d.r - d.v * 120);
      g.stroke();
    }
  }
}
