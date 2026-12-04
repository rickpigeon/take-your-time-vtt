/**
 * Take Your Time: a tela do macro antigo, agora com os campos dentro do módulo.
 * Faixa inclinada, letras recortadas, imagem atravessando a tela e "NOW LOADING..." girando.
 */
import { FONT_STACKS } from "../fields.mjs";

const TW = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg";

/** Número pseudoaleatório fixo por posição: todo mundo vê as letras com a mesma inclinação. */
function hash(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export default {
  id: "take-your-time",
  label: "Take Your Time",
  group: "Clássico",
  icon: "fa-solid fa-hourglass-half",
  hint: "A tela de loading do macro antigo: faixa inclinada, letras recortadas, uma imagem correndo pela tela e um ícone girando.",
  caption: false,
  omit: ["posicao", "pontinhos", "corTexto"],
  timing: { enter: 700, exit: 520 },
  defaults: {
    titulo: "TAKE YOUR TIME",
    subtitulo: "NOW LOADING",
    duracao: 5,
    fonte: FONT_STACKS.impacto
  },
  fields: [
    { key: "imagem", type: "image", label: "Imagem que atravessa a tela", default: `${TW}/1f426-200d-2b1b.svg` },
    { key: "imagemSilhueta", type: "boolean", label: "Imagem em silhueta (preta com contorno claro)", default: true },
    { key: "espelharImagem", type: "boolean", label: "Espelhar a imagem (use se ela correr de costas)", default: true },
    { key: "tamanhoImagem", type: "number", label: "Altura da imagem", min: 5, max: 60, step: 1, unit: "%", default: 22 },
    { key: "imagemGiro", type: "image", label: "Ícone que gira ao lado do subtítulo", default: `${TW}/2b50.svg` },
    { key: "giroSilhueta", type: "boolean", label: "Ícone na cor clara", default: true },
    { key: "fundo", type: "image", label: "Imagem de fundo (opcional)", default: "" },
    { key: "opacidadeFundo", type: "number", label: "Opacidade do fundo", min: 0, max: 1, step: 0.05, default: 0.35 },
    { key: "corPrincipal", type: "color", label: "Cor principal", default: "#a8841f" },
    { key: "corEscura", type: "color", label: "Cor escura", default: "#1c1709" },
    { key: "corClara", type: "color", label: "Cor clara", default: "#fffcf5" }
  ],

  build(ctx, o) {
    const { root, timing } = ctx;
    const run = timing.infinite ? 4500 : Math.min(6000, Math.max(2400, (timing.enter + timing.hold + timing.exit) * 0.84));
    ctx.vars({
      "--tyt-red": o.corPrincipal,
      "--tyt-dark": o.corEscura,
      "--tyt-light": o.corClara,
      "--tyt-img-h": `${o.tamanhoImagem}cqh`,
      "--tyt-bg-op": o.opacidadeFundo,
      "--tyt-run": `${Math.round(run)}ms`
    });

    if ( o.fundo ) ctx.img(o.fundo, "tyt-bgimg");
    ctx.div("tyt-rays");
    ctx.div("tyt-dots");
    ctx.div("tyt-dots tyt-dots--b");
    ctx.div("tyt-band");

    const title = ctx.div("tyt-title");
    const variants = ["a", "b", "c"];
    let i = 0;
    for ( const word of o.titulo.split(/\s+/).filter(Boolean) ) {
      const w = ctx.el("span", "tyt-word", title);
      for ( const ch of word ) {
        const s = ctx.text(`tyt-ch tyt-ch--${variants[Math.floor(hash(i) * 3)]}`, ch, w, "span");
        s.style.setProperty("--i", String(i));
        s.style.setProperty("--r", `${((hash(i + 101) - 0.5) * 18).toFixed(1)}deg`);
        s.style.setProperty("--s", (0.82 + hash(i + 202) * 0.36).toFixed(2));
        i++;
      }
    }

    if ( o.imagem ) {
      const runner = ctx.div("tyt-runner");
      runner.classList.toggle("is-silhouette", o.imagemSilhueta);
      runner.classList.toggle("is-mirrored", o.espelharImagem);
      ctx.img(o.imagem, "tyt-runner-img", runner);
    }

    const loading = ctx.div("tyt-loading");
    if ( o.imagemGiro ) {
      const spin = ctx.img(o.imagemGiro, "tyt-spin", loading);
      spin.classList.toggle("is-silhouette", o.giroSilhueta);
    }
    if ( o.subtitulo ) {
      const label = ctx.text("tyt-loading-text", o.subtitulo, loading, "span");
      const dots = ctx.el("span", "tyt-dots-text", label);
      for ( let d = 0; d < 3; d++ ) {
        const dot = ctx.text("tyt-dot", ".", dots, "span");
        dot.style.setProperty("--d", String(d));
      }
    }
    ctx.div("tyt-flash");
    root.classList.add("no-tail-fade");
  }
};
