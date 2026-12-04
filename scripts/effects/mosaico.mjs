/**
 * Mosaico: peças (hexágonos, quadrados, triângulos ou losangos) viram em onda até cobrir a tela,
 * brilham durante a espera e viram de volta na saída.
 */
import { TAU, clamp, easeInOut, makeRng, mix } from "../art.mjs";

const SHAPES = { hex: "Hexágonos", quadrado: "Quadrados", triangulo: "Triângulos", losango: "Losangos" };
const WAVES = { centro: "Do centro para fora", esquerda: "Da esquerda para a direita", diagonal: "Na diagonal", aleatoria: "Aleatória", espiral: "Em espiral" };

export default {
  id: "mosaico",
  label: "Mosaico",
  group: "Transições",
  icon: "fa-solid fa-border-all",
  hint: "Peças viram em onda até cobrir a tela e desviram na saída. Hexágonos, quadrados, triângulos ou losangos.",
  caption: "hud",
  timing: { enter: 1400, exit: 1400 },
  defaults: { duracao: 6, titulo: "", subtitulo: "", posicao: "centro", fonte: "\"Bruno Ace\", \"Signika\", \"Segoe UI\", sans-serif" },
  fields: [
    { key: "forma", type: "select", label: "Peças", choices: SHAPES, default: "hex" },
    { key: "onda", type: "select", label: "Onda", choices: WAVES, default: "centro" },
    { key: "tamanhoPeca", type: "number", label: "Tamanho das peças", min: 3, max: 16, step: 0.5, unit: "% da altura", default: 8 },
    { key: "cor1", type: "color", label: "Cor 1", default: "#0f2a44" },
    { key: "cor2", type: "color", label: "Cor 2", default: "#2c0f44" },
    { key: "corBorda", type: "color", label: "Cor do brilho das bordas", default: "#57d2ff" },
    { key: "brilho", type: "boolean", label: "Ondas de brilho durante a espera", default: true }
  ],

  build(ctx, o) {
    const rng = makeRng(ctx.seed ^ 0x3a1c);
    const cv = ctx.canvas("ms-canvas", ctx.root, { res: 1 });
    let tiles = [];
    const layout = c => {
      const { w, h } = c;
      const s = (o.tamanhoPeca / 100) * h;
      tiles = [];
      const push = (x, y, kind) => tiles.push({ x, y, kind, jitter: rng(), tone: rng.range(-0.08, 0.08) });
      if ( o.forma === "hex" ) {
        const r = s / 2;
        const dx = Math.sqrt(3) * r;
        const dy = 1.5 * r;
        for ( let row = -1; row * dy < h + dy; row++ ) {
          for ( let col = -1; col * dx < w + dx; col++ ) push(col * dx + (row & 1 ? dx / 2 : 0), row * dy, 0);
        }
      }
      else if ( o.forma === "triangulo" ) {
        const hh = s * 0.866;
        for ( let row = -1; row * hh < h + hh; row++ ) {
          for ( let col = -2; col * s / 2 < w + s; col++ ) push(col * s / 2, row * hh, (col + row) & 1);
        }
      }
      else if ( o.forma === "losango" ) {
        for ( let row = -1; row * s / 2 < h + s; row++ ) {
          for ( let col = -1; col * s < w + s; col++ ) push(col * s + (row & 1 ? s / 2 : 0), row * s / 2, 0);
        }
      }
      else {
        for ( let row = 0; row * s < h + s; row++ ) {
          for ( let col = 0; col * s < w + s; col++ ) push(col * s + s / 2, row * s + s / 2, 0);
        }
      }
      const cx = w / 2;
      const cy = h / 2;
      const maxD = Math.hypot(cx, cy);
      for ( const t of tiles ) {
        let d;
        switch ( o.onda ) {
          case "esquerda": d = t.x / w; break;
          case "diagonal": d = (t.x / w + t.y / h) / 2; break;
          case "aleatoria": d = t.jitter; break;
          case "espiral": {
            const ang = (Math.atan2(t.y - cy, t.x - cx) + Math.PI) / TAU;
            d = (Math.hypot(t.x - cx, t.y - cy) / maxD) * 0.6 + ang * 0.4;
            break;
          }
          default: d = Math.hypot(t.x - cx, t.y - cy) / maxD;
        }
        t.d = clamp(d * 0.85 + t.jitter * 0.15);
        t.color = mix(o.cor1, o.cor2, clamp(t.x / w * 0.7 + t.y / h * 0.3 + t.tone));
      }
      c.size = s;
    };
    cv.onResize = layout;
    layout(cv);

    const path = (g, t, s, k) => {
      const r = (s / 2) * k;
      g.beginPath();
      if ( o.forma === "hex" ) {
        for ( let i = 0; i < 6; i++ ) {
          const a = TAU * (i / 6) + Math.PI / 6;
          const x = t.x + Math.cos(a) * r * 1.02;
          const y = t.y + Math.sin(a) * r * 1.02;
          if ( i ) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
      }
      else if ( o.forma === "triangulo" ) {
        const hh = s * 0.866;
        const cy = t.y + hh / 2;
        const up = t.kind === 0;
        const ty = up ? cy - hh / 2 * k : cy + hh / 2 * k;
        const by = up ? cy + hh / 2 * k : cy - hh / 2 * k;
        g.moveTo(t.x, ty);
        g.lineTo(t.x + r * 1.02, by);
        g.lineTo(t.x - r * 1.02, by);
      }
      else if ( o.forma === "losango" ) {
        g.moveTo(t.x, t.y - r);
        g.lineTo(t.x + r * 1.01, t.y);
        g.lineTo(t.x, t.y + r);
        g.lineTo(t.x - r * 1.01, t.y);
      }
      else g.rect(t.x - r * 1.01, t.y - r * 1.01, r * 2.02, r * 2.02);
      g.closePath();
    };

    ctx.frame(({ t: now, phase, p }) => {
      const { g, w, h } = cv;
      const s = cv.size;
      g.clearRect(0, 0, w, h);
      const SPAN = 0.42;
      g.lineWidth = Math.max(1, s * 0.03);
      for ( const t of tiles ) {
        let k;
        if ( phase === "in" ) k = clamp((p - t.d * (1 - SPAN)) / SPAN);
        else if ( phase === "out" ) k = 1 - clamp((p - t.d * (1 - SPAN)) / SPAN);
        else k = 1;
        if ( k <= 0 ) continue;
        const e = easeInOut(k);
        /* virar: a peça "gira" no eixo vertical (cos), mostrando o verso escuro no começo */
        const flip = Math.cos((1 - e) * Math.PI / 2);
        g.save();
        g.translate(t.x, t.y);
        g.scale(Math.max(0.02, flip), 1);
        g.translate(-t.x, -t.y);
        path(g, t, s, 0.6 + 0.4 * e);
        g.fillStyle = e < 0.5 ? mix(t.color, "#000000", 0.5) : t.color;
        g.fill();
        let glow = 0.25 + 0.75 * (1 - e);
        if ( phase === "hold" && o.brilho ) {
          const wave = Math.sin(now / 420 - t.d * 14);
          glow = Math.max(0.12, wave > 0.85 ? (wave - 0.85) / 0.15 : 0.12);
        }
        g.strokeStyle = o.corBorda;
        g.globalAlpha = glow;
        g.stroke();
        g.globalAlpha = 1;
        g.restore();
      }
    });
  }
};
