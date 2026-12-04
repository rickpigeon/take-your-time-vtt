/**
 * Sinal: chiado de TV, faixas de interferência e uma transmissão que se estabiliza — terminal de
 * fósforo verde, fita de vídeo ou holograma. As linhas da mensagem são digitadas na tela.
 * Na saída, a tela "desliga" como um tubo antigo.
 */
import { clamp, makeRng } from "../art.mjs";

const STYLES = {
  terminal: { label: "Terminal (fósforo verde)", color: "#5dff8a", back: "#031207" },
  ambar: { label: "Terminal âmbar", color: "#ffb43a", back: "#140a02" },
  fita: { label: "Fita de vídeo", color: "#f2f2f2", back: "#1c2fae" },
  holograma: { label: "Holograma", color: "#6fe6ff", back: "#020a12" },
  alerta: { label: "Alerta vermelho", color: "#ff5a4a", back: "#140303" }
};

export default {
  id: "sinal",
  label: "Sinal e transmissão",
  group: "Ficção científica",
  icon: "fa-solid fa-tv",
  hint: "Chiado, interferência e uma mensagem digitada na tela: terminal, fita de vídeo, holograma ou alerta. Desliga como TV antiga.",
  caption: "terminal",
  omit: ["corTexto"],
  timing: { enter: 1400, exit: 900 },
  defaults: { duracao: 9, titulo: "TRANSMISSÃO RECEBIDA", subtitulo: "", posicao: "topo", fonte: "\"Courier New\", Courier, monospace" },
  fields: [
    { key: "estilo", type: "select", label: "Estilo", choices: Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, v.label])), default: "terminal" },
    { key: "linhas", type: "textarea", label: "Mensagem (uma linha por linha)", max: 900, default: "> conectando ao posto avançado...\n> sinal fraco, 3 de 5\n> aguardem novas ordens" },
    { key: "velocidadeDigitacao", type: "number", label: "Letras por segundo", min: 5, max: 120, step: 1, default: 38 },
    { key: "chiado", type: "number", label: "Chiado e interferência", min: 0, max: 1.5, step: 0.1, unit: "×", default: 1 },
    { key: "cor", type: "color", optional: true, label: "Cor do texto", default: "", sample: o => (STYLES[o.estilo] ?? STYLES.terminal).color }
  ],

  build(ctx, o) {
    const st = STYLES[o.estilo] ?? STYLES.terminal;
    const color = o.cor || st.color;
    const rng = makeRng(ctx.seed ^ 0x5e5e);
    ctx.vars({ "--sg-color": color, "--sg-back": st.back, "--tyt-text": color });
    ctx.root.classList.add(`sg-${o.estilo}`);
    const tube = ctx.div("sg-tube");
    const screen = ctx.div("sg-screen", tube);
    const noiseCv = ctx.canvas("sg-noise", screen, { res: 0.35, maxDpr: 1 });
    const body = ctx.div("sg-body", screen);
    if ( o.estilo === "fita" ) {
      ctx.text("sg-osd", "▶ PLAY", screen);
      ctx.text("sg-osd sg-osd--r", "SP 0:00:00", screen);
    }
    if ( o.estilo === "alerta" ) ctx.div("sg-alarm", screen);
    const lines = String(o.linhas ?? "").split(/\r?\n/).slice(0, 14);
    const lineEls = lines.map(() => ctx.el("div", "sg-line", body));
    const cursor = ctx.el("span", "sg-cursor", body);
    cursor.textContent = "█";
    ctx.div("sg-scan", screen);
    ctx.div("sg-roll", screen);
    ctx.div("sg-glass", tube);
    const counter = screen.querySelector(".sg-osd--r");

    const { enter, exit } = ctx.timing;
    let typed = 0;
    let typeStart = null;
    const total = lines.reduce((s, l) => s + [...l].length + 6, 0);
    let glitchT = 0;
    let lastNoise = 0;

    ctx.frame(({ now, t, dt, phase, p }) => {
      /* chiado: forte na entrada, baixo durante a espera */
      const strength = (phase === "in" ? 1 - p * 0.85 : phase === "out" ? 0.4 + p : 0.12) * o.chiado;
      noiseCv.el.style.opacity = String(clamp(strength));
      if ( now - lastNoise > 50 && strength > 0.02 ) {
        lastNoise = now;
        const { g, w, h } = noiseCv;
        const img = g.createImageData(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
        const d = img.data;
        for ( let i = 0; i < d.length; i += 4 ) {
          const v = (Math.random() * 255) | 0;
          d[i] = d[i + 1] = d[i + 2] = v;
          d[i + 3] = 255;
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.putImageData(img, 0, 0);
      }
      /* digitação */
      if ( phase !== "in" && typeStart === null ) typeStart = now;
      if ( typeStart !== null && phase !== "out" ) {
        const want = Math.floor(((now - typeStart) / 1000) * o.velocidadeDigitacao);
        if ( want !== typed ) {
          typed = Math.min(want, total);
          let left = typed;
          lines.forEach((l, i) => {
            const chars = [...l];
            const n = clamp(left, 0, chars.length);
            lineEls[i].textContent = chars.slice(0, n).join("");
            left -= chars.length + 6;
          });
          let cur = 0;
          let acc = 0;
          for ( let i = 0; i < lines.length; i++ ) {
            acc += [...lines[i]].length + 6;
            if ( typed < acc ) {
              cur = i;
              break;
            }
            cur = i;
          }
          lineEls[cur]?.after(cursor);
        }
      }
      /* falhas de sinal de vez em quando */
      glitchT -= dt;
      if ( glitchT <= 0 && o.chiado > 0 ) {
        glitchT = rng.range(1400, 4200) / o.chiado;
        const dx = rng.range(-1.6, 1.6);
        body.animate([{ transform: "none", filter: "none" }, { transform: `translate(${dx}cqh, 0) skewX(${dx * 2}deg)`, filter: "hue-rotate(40deg)" }, { transform: "none", filter: "none" }], { duration: rng.range(90, 220), easing: "steps(3)" });
      }
      if ( counter ) {
        const s = Math.floor(t / 1000);
        counter.textContent = `SP 0:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      }
    });

    /* entra: a tela acende do ponto para a linha e para o quadro */
    ctx.tween(tube, [
      { transform: "scale(0.004, 0.004)", filter: "brightness(6)" },
      { transform: "scale(1, 0.006)", filter: "brightness(4)", offset: 0.22 },
      { transform: "scale(1, 1)", filter: "brightness(1.6)", offset: 0.42 },
      { transform: "scale(1, 1)", filter: "brightness(1)" }
    ], { duration: enter, easing: "cubic-bezier(.3,.7,.3,1)" });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      ctx.tween(tube, [
        { transform: "scale(1, 1)", filter: "brightness(1)" },
        { transform: "scale(1, 0.006)", filter: "brightness(5)", offset: 0.45 },
        { transform: "scale(0.004, 0.004)", filter: "brightness(8)", offset: 0.8 },
        { transform: "scale(0, 0)", filter: "brightness(8)" }
      ], { duration: exit, easing: "cubic-bezier(.6,0,.6,1)" });
    });
  }
};
