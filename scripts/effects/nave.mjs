/**
 * Nave cruzando: a nave entra pela esquerda, fica no meio da tela enquanto as estrelas passam
 * (a câmera acompanha a nave) e na saída acelera para fora pela direita.
 */
import { easeIn, makeRng, rgba } from "../art.mjs";
import { FIGHTER, FREIGHTER, shipMarkup } from "./ships.mjs";

const MODELS = { caca: "Caça", cargueiro: "Cargueiro", imagem: "Minha imagem (campo abaixo)" };
const SCENES = { espaco: "Espaço profundo", nebulosa: "Nebulosa", planeta: "Passando por um planeta" };

export default {
  id: "nave",
  label: "Nave cruzando",
  group: "Viagem",
  icon: "fa-solid fa-shuttle-space",
  hint: "A nave entra de lado e fica no meio da tela com as estrelas passando; na saída ela acelera e some pela direita.",
  caption: "hud",
  timing: { enter: 1500, exit: 1300 },
  defaults: { duracao: 7, titulo: "", subtitulo: "", posicao: "baixo", fonte: "\"Bruno Ace\", \"Signika\", \"Segoe UI\", sans-serif", corTexto: "#bfefff" },
  fields: [
    { key: "modelo", type: "select", label: "Nave", choices: MODELS, default: "caca" },
    { key: "imagem", type: "image", label: "Imagem da nave (de lado, bico para a direita)", default: "" },
    { key: "espelhar", type: "boolean", label: "Espelhar a imagem", default: false },
    { key: "tamanho", type: "number", label: "Tamanho da nave", min: 8, max: 60, step: 1, unit: "%", default: 24 },
    { key: "cenario", type: "select", label: "Cenário", choices: SCENES, default: "nebulosa" },
    { key: "corMotor", type: "color", label: "Cor do motor", default: "#7fe0ff" },
    { key: "corCasco", type: "color", label: "Cor do casco", default: "#8796a8" },
    { key: "corDetalhe", type: "color", label: "Cor da faixa", default: "#ff6a3d" },
    { key: "corNebulosa", type: "color", label: "Cor da nebulosa", default: "#6b3fd6" }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0xa11e);
    ctx.vars({ "--nv-engine": o.corMotor, "--nv-hull": o.corCasco, "--nv-accent": o.corDetalhe, "--nv-neb": o.corNebulosa, "--nv-size": `${o.tamanho}cqh` });
    ctx.root.classList.add(`nv-scene-${o.cenario}`);
    ctx.div("nv-space");
    if ( o.cenario !== "espaco" ) {
      const neb = ctx.div("nv-nebula");
      neb.style.setProperty("--nx", `${rng.range(20, 70)}%`);
      neb.style.setProperty("--ny", `${rng.range(20, 60)}%`);
    }
    if ( o.cenario === "planeta" ) {
      const planet = ctx.div("nv-planet");
      ctx.div("nv-planet-bands", planet);
      ctx.div("nv-planet-shade", planet);
    }
    const stars = ctx.canvas("nv-stars");
    const field = Array.from({ length: 240 }, () => ({
      x: rng(),
      y: rng(),
      z: rng.pick([0.25, 0.45, 0.7, 1]),
      r: rng.range(0.4, 1.5),
      a: rng.range(0.4, 1)
    }));

    const fly = ctx.div("nv-fly");
    const bob = ctx.div("nv-bob", fly);
    const flame = ctx.div("nv-flame", bob);
    let model = o.modelo === "cargueiro" ? FREIGHTER : FIGHTER;
    if ( o.modelo === "imagem" && o.imagem ) {
      const img = ctx.img(o.imagem, "nv-img", bob);
      if ( o.espelhar ) img.classList.add("is-mirrored");
      model = null;
      flame.style.left = "-2%";
      flame.style.top = "50%";
      flame.style.height = "22%";
    }
    else {
      bob.append(svgFrom(model));
      flame.style.left = `${model.engine.x * 100}%`;
      flame.style.top = `${model.engine.y * 100}%`;
      flame.style.height = `${model.engine.h * 100}%`;
      bob.style.aspectRatio = model.viewBox.split(" ").slice(2).join(" / ");
    }

    let speed = 1;
    ctx.frame(({ dt, phase, p }) => {
      const { g, w, h } = stars;
      g.clearRect(0, 0, w, h);
      speed = phase === "out" ? 1 + easeIn(p) * 2.2 : phase === "in" ? 1.6 - p * 0.6 : 1;
      const k = (dt / 1000) * speed;
      for ( const s of field ) {
        s.x -= k * s.z * 0.55;
        if ( s.x < -0.05 ) {
          s.x += 1.1;
          s.y = rng();
        }
        const x = s.x * w;
        const y = s.y * h;
        const len = Math.max(1, s.z * s.z * 46 * speed);
        g.strokeStyle = rgba("#ffffff", s.a * (0.4 + s.z * 0.6));
        g.lineWidth = s.r * (0.5 + s.z);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + len, y);
        g.stroke();
      }
    });

    const { enter, exit } = ctx.timing;
    ctx.tween(fly, [
      { transform: "translateX(-95cqw) scale(0.9)" },
      { transform: "translateX(4cqw) scale(1)", offset: 0.75 },
      { transform: "translateX(0) scale(1)" }
    ], { duration: enter, easing: "cubic-bezier(.15,.7,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      ctx.root.classList.add("nv-boost");
      ctx.tween(fly, [
        { transform: "translateX(0) scale(1)" },
        { transform: "translateX(-3cqw) scale(1)", offset: 0.25 },
        { transform: "translateX(110cqw) scale(1.05)" }
      ], { duration: exit * 0.8, easing: "cubic-bezier(.6,0,.9,.4)" });
    });
  }
};

function svgFrom(model) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", model.viewBox);
  svg.classList.add("nv-svg");
  svg.innerHTML = shipMarkup(model);
  return svg;
}
