/**
 * Cortina de teatro: o pano de veludo fecha (pelos lados ou descendo), fica balançando sob o
 * holofote e depois abre de novo.
 */
import { makeRng } from "../art.mjs";

export default {
  id: "cortina",
  label: "Cortina de teatro",
  group: "Transições",
  icon: "fa-solid fa-masks-theater",
  hint: "O pano de veludo fecha, fica sob o holofote com o título e abre de novo. Bom para intervalo e fim de ato.",
  caption: "cinema",
  timing: { enter: 1900, exit: 2100 },
  defaults: { duracao: 7, titulo: "Intervalo", subtitulo: "", posicao: "centro", corTexto: "#f6e3b4" },
  fields: [
    { key: "abertura", type: "select", label: "Como abre e fecha", choices: { lados: "Duas folhas, pelos lados", sobe: "Um pano só, que desce e sobe" }, default: "lados" },
    { key: "corPano", type: "color", label: "Cor do veludo", default: "#7d0f1a" },
    { key: "corFranja", type: "color", label: "Cor da franja e dos detalhes", default: "#d6ad4c" },
    { key: "bambinela", type: "boolean", label: "Bambinela (o pano curto de cima)", default: true },
    { key: "holofote", type: "boolean", label: "Holofote", default: true },
    { key: "palco", type: "boolean", label: "Palco com luzes de ribalta", default: true }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0xc047);
    ctx.vars({ "--ct-cloth": o.corPano, "--ct-fringe": o.corFranja, "--ct-floor": o.palco ? "9cqh" : "0px" });
    ctx.root.classList.add(`ct-${o.abertura}`);
    const stage = ctx.div("ct-stage");
    if ( o.palco ) {
      const floor = ctx.div("ct-floor", stage);
      for ( let i = 0; i < 9; i++ ) {
        const l = ctx.div("ct-footlight", floor);
        l.style.left = `${6 + i * 11}%`;
        l.style.animationDelay = `${-rng() * 2}s`;
      }
    }
    const panels = o.abertura === "sobe" ? [ctx.div("ct-panel ct-panel--full", stage)] : [ctx.div("ct-panel ct-panel--left", stage), ctx.div("ct-panel ct-panel--right", stage)];
    for ( const p of panels ) {
      ctx.div("ct-folds", p);
      ctx.div("ct-hem", p);
    }
    let valance = null;
    if ( o.bambinela ) {
      valance = ctx.div("ct-valance", stage);
      ctx.div("ct-valance-band", valance);
    }
    const spot = o.holofote ? ctx.div("ct-spot", stage) : null;
    ctx.div("ct-shade", stage);

    const { enter, exit } = ctx.timing;
    const closeEase = "cubic-bezier(.3,.05,.25,1)";
    if ( o.abertura === "sobe" ) {
      ctx.tween(panels[0], [{ transform: "translateY(-102%)" }, { transform: "translateY(1.5%)", offset: 0.82 }, { transform: "translateY(0)" }], { duration: enter, easing: closeEase });
    }
    else {
      ctx.tween(panels[0], [{ transform: "scaleX(0.14)" }, { transform: "scaleX(1.02)", offset: 0.84 }, { transform: "scaleX(1)" }], { duration: enter, easing: closeEase });
      ctx.tween(panels[1], [{ transform: "scaleX(0.14)" }, { transform: "scaleX(1.02)", offset: 0.84 }, { transform: "scaleX(1)" }], { duration: enter, easing: closeEase });
    }
    stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.min(500, enter * 0.3), easing: "ease-out" });
    if ( valance ) ctx.tween(valance, [{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }], { duration: enter * 0.6, easing: "cubic-bezier(.2,.7,.3,1)" });
    if ( spot ) ctx.tween(spot, [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: enter + 500, easing: "ease-out" });

    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      const openEase = "cubic-bezier(.55,0,.2,1)";
      if ( spot ) ctx.tween(spot, [null, { opacity: 0 }], { duration: exit * 0.3 });
      if ( o.abertura === "sobe" ) {
        ctx.tween(panels[0], [null, { transform: "translateY(-104%)" }], { duration: exit * 0.85, easing: openEase });
      }
      else {
        for ( const p of panels ) ctx.tween(p, [null, { transform: "scaleX(0.12)" }], { duration: exit * 0.85, easing: openEase });
      }
      stage.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: exit, fill: "forwards" });
      if ( valance ) ctx.tween(valance, [null, { transform: "translateY(-100%)" }], { duration: exit * 0.5, delay: exit * 0.5, easing: "ease-in" });
      const floor = stage.querySelector(".ct-floor");
      if ( floor ) floor.animate([{ opacity: 1 }, { opacity: 0 }], { duration: exit * 0.5, delay: exit * 0.45, fill: "forwards" });
    });
  }
};
