/**
 * Salto no hiperespaço: a nave vista de trás, num túnel de luz, como uma tela de carregamento
 * de jogo de ficção científica. Entra com o salto (as estrelas viram riscos), fica no túnel e,
 * na saída, a nave dispara para o fundo e o túnel se desfaz.
 */
import { TAU, clamp, easeIn, easeOut, lerp, makeRng, mix, rgba } from "../art.mjs";
import { REAR, shipMarkup } from "./ships.mjs";

export default {
  id: "salto",
  label: "Salto no hiperespaço",
  group: "Viagem",
  icon: "fa-solid fa-rocket",
  hint: "A nave vista de trás atravessando um túnel de luz, como uma tela de carregamento entre missões.",
  caption: "hud",
  timing: { enter: 2200, exit: 1600 },
  defaults: { duracao: 9, titulo: "", subtitulo: "EM ROTA", pontinhos: true, posicao: "canto", fonte: "\"Bruno Ace\", \"Signika\", \"Segoe UI\", sans-serif", corTexto: "#bfefff" },
  fields: [
    { key: "imagem", type: "image", label: "Imagem da nave vista de trás (opcional)", default: "" },
    { key: "tamanho", type: "number", label: "Tamanho da nave", min: 10, max: 70, step: 1, unit: "%", default: 30 },
    { key: "corA", type: "color", label: "Cor do túnel", default: "#4fc3ff" },
    { key: "corB", type: "color", label: "Segunda cor do túnel", default: "#b45cff" },
    { key: "corMotor", type: "color", label: "Cor dos motores", default: "#7fe0ff" },
    { key: "densidade", type: "number", label: "Densidade de riscos", min: 0.3, max: 2, step: 0.1, unit: "×", default: 1 },
    { key: "balanco", type: "boolean", label: "A nave balança e a câmera gira devagar", default: true }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0x5a170);
    ctx.vars({ "--sj-a": o.corA, "--sj-b": o.corB, "--nv-engine": o.corMotor, "--sj-size": `${o.tamanho}cqh` });
    ctx.div("sj-bg");
    const cam = ctx.div("sj-cam");
    if ( o.balanco ) cam.classList.add("is-rolling");
    const cv = ctx.canvas("sj-tunnel", cam);
    ctx.div("sj-glow", cam);
    const ship = ctx.div("sj-ship");
    const sway = ctx.div("sj-sway", ship);
    if ( !o.balanco ) sway.style.animation = "none";
    if ( o.imagem ) ctx.img(o.imagem, "sj-img", sway);
    else {
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", REAR.viewBox);
      svg.classList.add("sj-svg");
      svg.innerHTML = shipMarkup(REAR);
      sway.append(svg);
    }
    ctx.div("sj-trail", sway);
    const flash = ctx.div("sj-flash");

    const N = Math.round(520 * o.densidade);
    const stars = Array.from({ length: N }, () => newStar(rng, true));
    const rings = Array.from({ length: 7 }, (_, i) => ({ z: (i / 7) * 1, a: rng() * TAU }));
    let warp = 0.02;
    ctx.frame(({ dt, phase, p }) => {
      const { g, w, h } = cv;
      if ( phase === "in" ) warp = p < 0.62 ? lerp(0.02, 0.06, p / 0.62) : lerp(0.06, 1, easeIn((p - 0.62) / 0.38));
      else if ( phase === "hold" ) warp = 1;
      else warp = lerp(1, 0.05, easeOut(clamp(p * 1.4)));
      const speed = 0.08 + warp * 1.9;
      g.fillStyle = `rgba(1,3,10,${0.35 + (1 - warp) * 0.6})`;
      g.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.47;
      const f = Math.max(w, h) * 0.55;
      const k = dt / 1000;
      g.globalCompositeOperation = "lighter";
      /* anéis do túnel */
      for ( const r of rings ) {
        r.z -= k * speed * 0.6;
        if ( r.z <= 0.04 ) r.z += 1;
        const rad = (f * 0.18) / r.z;
        const alpha = clamp(warp * 1.2 - 0.2) * clamp((1 - r.z) * 1.5) * 0.1;
        if ( alpha <= 0.005 ) continue;
        g.strokeStyle = rgba(mix(o.corA, o.corB, r.z), alpha);
        g.lineWidth = Math.max(1, 12 / r.z);
        g.beginPath();
        g.ellipse(cx, cy, rad, rad * 0.86, 0, 0, TAU);
        g.stroke();
      }
      /* estrelas que viram riscos */
      for ( const s of stars ) {
        const z0 = s.z;
        s.z -= k * speed;
        if ( s.z <= 0.02 ) {
          Object.assign(s, newStar(rng, false));
          continue;
        }
        const x1 = cx + (s.x / s.z) * f * 0.1;
        const y1 = cy + (s.y / s.z) * f * 0.1;
        const zt = Math.min(1.2, z0 + warp * 0.12);
        const x0 = cx + (s.x / zt) * f * 0.1;
        const y0 = cy + (s.y / zt) * f * 0.1;
        const near = clamp(1 - s.z);
        const col = warp > 0.3 ? mix(o.corA, o.corB, s.hue) : "#ffffff";
        g.strokeStyle = rgba(warp > 0.3 ? mix(col, "#ffffff", 0.35) : col, clamp(near * 1.3) * s.a);
        g.lineWidth = 0.4 + near * 2.2;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
    });

    const { enter, exit } = ctx.timing;
    ctx.tween(flash, [{ opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 0.85, offset: 0.86 }, { opacity: 0 }], { duration: enter + 500 });
    ctx.tween(ship, [
      { transform: "translateY(26cqh) scale(1.5)", opacity: 0 },
      { transform: "translateY(6cqh) scale(1.08)", opacity: 1, offset: 0.55 },
      { transform: "translateY(0) scale(1)", opacity: 1 }
    ], { duration: enter, easing: "cubic-bezier(.25,.6,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase === "hold" ) ctx.root.classList.add("sj-warp");
      if ( phase !== "out" ) return;
      ctx.tween(ship, [
        { transform: "translateY(0) scale(1)", opacity: 1 },
        { transform: "translateY(2cqh) scale(1.06)", opacity: 1, offset: 0.2 },
        { transform: "translateY(-6cqh) scale(0.02)", opacity: 0 }
      ], { duration: exit * 0.75, easing: "cubic-bezier(.7,0,.9,.5)" });
      ctx.tween(flash, [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 0.7, offset: 0.62 }, { opacity: 0 }], { duration: exit });
    });
  }
};

function newStar(rng, initial) {
  const a = rng() * TAU;
  const r = rng.range(0.15, 1.6);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: initial ? rng.range(0.05, 1.2) : rng.range(0.9, 1.2), a: rng.range(0.5, 1), hue: rng() };
}
