/**
 * Livro de capítulos: um livro aberto na mesa, as páginas viram sozinhas e o título do capítulo
 * aparece escrito na página da direita.
 */
import { makeRng } from "../art.mjs";

const COVERS = {
  couro: { label: "Couro marrom", cover: "#4a2a14", trim: "#c9a24a", paper: "#efe2c2" },
  grimorio: { label: "Grimório (roxo com runas)", cover: "#2a1238", trim: "#b48cff", paper: "#e8dcc8" },
  diario: { label: "Diário de viagem (verde)", cover: "#23402e", trim: "#d8c07a", paper: "#f1e8d0" },
  sagrado: { label: "Livro sagrado (branco e ouro)", cover: "#e8e0cc", trim: "#c9a24a", paper: "#f6efdd" },
  proibido: { label: "Tomo proibido (vermelho escuro)", cover: "#3a0a0e", trim: "#8a1a1a", paper: "#dccfb4" }
};

export default {
  id: "livro",
  label: "Livro de capítulos",
  group: "Narrativa",
  icon: "fa-solid fa-book-open",
  hint: "Um livro aberto na mesa, as páginas viram e o título do capítulo aparece na página. Bom para começo de sessão.",
  caption: false,
  omit: ["posicao"],
  timing: { enter: 1500, exit: 1400 },
  defaults: { duracao: 8, titulo: "Capítulo I", subtitulo: "O começo da jornada", corTexto: "#3a230f", fonte: "\"Modesto Condensed\", \"Amiri\", Georgia, serif" },
  fields: [
    { key: "capa", type: "select", label: "Livro", choices: Object.fromEntries(Object.entries(COVERS).map(([k, v]) => [k, v.label])), default: "couro" },
    { key: "paginas", type: "number", label: "Páginas que viram", min: 0, max: 10, step: 1, default: 4 },
    { key: "capitular", type: "boolean", label: "Letra capitular e ornamentos", default: true },
    { key: "velas", type: "boolean", label: "Luz de vela", default: true },
    { key: "corCapa", type: "color", optional: true, label: "Cor da capa", default: "", sample: o => (COVERS[o.capa] ?? COVERS.couro).cover }
  ],

  build(ctx, o) {
    const cv = COVERS[o.capa] ?? COVERS.couro;
    const rng = makeRng(ctx.seed ^ 0xb00c);
    ctx.vars({ "--lv-cover": o.corCapa || cv.cover, "--lv-trim": cv.trim, "--lv-paper": cv.paper });
    ctx.root.classList.add(`lv-${o.capa}`);
    const scene = ctx.div("lv-scene");
    ctx.div("lv-table", scene);
    const book = ctx.div("lv-book", scene);
    ctx.div("lv-cover", book);
    const left = ctx.div("lv-page lv-page--left", book);
    const right = ctx.div("lv-page lv-page--right", book);
    ctx.div("lv-lines", left);
    if ( o.capitular ) {
      const orn = ctx.html("<svg class=\"lv-ornament\" viewBox=\"0 0 200 200\"><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><circle cx=\"100\" cy=\"100\" r=\"70\"/><circle cx=\"100\" cy=\"100\" r=\"58\" stroke-dasharray=\"3 6\"/><path d=\"M100 20 L112 88 L180 100 L112 112 L100 180 L88 112 L20 100 L88 88 Z\"/><path d=\"M100 46 L106 94 L154 100 L106 106 L100 154 L94 106 L46 100 L94 94 Z\" fill=\"currentColor\" opacity=\".25\"/></g></svg>", left);
      orn.style.rotate = `${rng.int(0, 45)}deg`;
    }
    const content = ctx.div("lv-content", right);
    if ( o.titulo ) {
      const title = ctx.div("lv-title", content);
      const first = [...o.titulo][0] ?? "";
      if ( o.capitular && first ) {
        ctx.text("lv-dropcap", first, title, "span");
        ctx.text("", o.titulo.slice(first.length), title, "span");
      }
      else title.textContent = o.titulo;
    }
    if ( o.titulo && o.subtitulo ) ctx.html("<svg class=\"lv-rule\" viewBox=\"0 0 300 20\"><path d=\"M0 10 H120 M180 10 H300\" stroke=\"currentColor\" stroke-width=\"1.5\"/><path d=\"M150 2 L160 10 L150 18 L140 10 Z\" fill=\"currentColor\"/></svg>", content);
    if ( o.subtitulo ) ctx.text("lv-sub", o.subtitulo, content);
    ctx.div("lv-lines lv-lines--short", right);

    /* páginas que viram, da direita para a esquerda */
    const n = Math.round(o.paginas);
    const flips = [];
    for ( let i = 0; i < n; i++ ) {
      const leaf = ctx.div("lv-leaf", book);
      ctx.div("lv-leaf-face lv-leaf-front", leaf);
      ctx.div("lv-leaf-face lv-leaf-back", leaf);
      leaf.style.zIndex = String(20 + n - i);
      flips.push(leaf);
    }
    const glow = o.velas ? ctx.div("lv-candle", scene) : null;
    ctx.div("lv-vignette", scene);

    const { enter, exit } = ctx.timing;
    ctx.tween(scene, [{ opacity: 0, transform: "scale(1.25) translateY(6cqh)" }, { opacity: 1, transform: "scale(1) translateY(0)" }], { duration: enter, easing: "cubic-bezier(.2,.7,.25,1)" });
    const flipStart = enter * 0.55;
    const each = Math.min(520, 2400 / Math.max(1, n));
    flips.forEach((leaf, i) => {
      const dz = (n - i) * 0.6;
      leaf.animate([
        { transform: `translateZ(${dz}px) rotateY(0deg)`, opacity: 1 },
        { transform: `translateZ(${dz}px) rotateY(-172deg)`, opacity: 1, offset: 0.9 },
        { transform: `translateZ(${dz}px) rotateY(-180deg)`, opacity: 0 }
      ], { duration: each * 1.8, delay: flipStart + i * each, easing: "cubic-bezier(.45,.05,.35,1)", fill: "both" });
    });
    content.animate([{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 900, delay: flipStart + n * each + each * 0.8, easing: "ease-out", fill: "both" });
    if ( glow ) glow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: enter, fill: "both" });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      ctx.tween(scene, [null, { opacity: 0, transform: "scale(0.92) translateY(2cqh)" }], { duration: exit, easing: "cubic-bezier(.5,0,.75,0)" });
    });
  }
};
