/**
 * Corredor: avanço em primeira pessoa por um túnel (masmorra, caverna, cripta, escadaria ou
 * nave), com tochas ou luzes nas paredes. Tudo em canvas 2D com projeção simples, sem 3D do CSS.
 */
import { TAU, clamp, lerp, makeNoise, makeRng, mix } from "../art.mjs";

const KINDS = {
  masmorra: { label: "Masmorra (pedra e tochas)", wall: "#5a5048", floor: "#3a332c", ceil: "#2e2823", mortar: "#1c1814", light: "#ffae4a", torch: true, arch: true },
  caverna: { label: "Caverna (cristais)", wall: "#3f3a44", floor: "#2c2830", ceil: "#26222c", mortar: "#141218", light: "#6ad8ff", crystal: true, rough: true },
  cripta: { label: "Cripta (velas e nichos)", wall: "#6b6458", floor: "#433d34", ceil: "#37322b", mortar: "#221e18", light: "#ffd27a", candle: true, arch: true, niche: true },
  escada: { label: "Escadaria descendo", wall: "#55504a", floor: "#3c3630", ceil: "#2c2824", mortar: "#1a1714", light: "#ff9a3c", torch: true, stairs: true, arch: true },
  nave: { label: "Corredor de nave", wall: "#2c3440", floor: "#1c222a", ceil: "#232a34", mortar: "#0c1016", light: "#4ae0ff", neon: true }
};

export default {
  id: "corredor",
  label: "Corredor",
  group: "Portas e portais",
  icon: "fa-solid fa-dungeon",
  hint: "Avançando por um túnel em primeira pessoa: masmorra com tochas, caverna de cristais, cripta, escadaria ou corredor de nave.",
  caption: "cinema",
  timing: { enter: 1600, exit: 1800 },
  defaults: { duracao: 8, titulo: "", subtitulo: "", posicao: "baixo" },
  fields: [
    { key: "tipo", type: "select", label: "Lugar", choices: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), default: "masmorra" },
    { key: "velocidade", type: "number", label: "Velocidade", min: 0.3, max: 3, step: 0.1, unit: "×", default: 1 },
    { key: "balanco", type: "number", label: "Balanço dos passos", min: 0, max: 2, step: 0.1, unit: "×", default: 1 },
    { key: "corLuz", type: "color", optional: true, label: "Cor das luzes", default: "", sample: o => (KINDS[o.tipo] ?? KINDS.masmorra).light },
    { key: "fim", type: "select", label: "Na saída", choices: { luz: "Luz no fim do túnel", escuro: "Apaga no escuro" }, default: "luz" }
  ],

  build(ctx, o) {
    const kind = KINDS[o.tipo] ?? KINDS.masmorra;
    const light = o.corLuz || kind.light;
    const rng = makeRng(ctx.seed ^ 0xc0dd);
    const noise = makeNoise(rng.int(1, 9999));
    const cv = ctx.canvas("cr-canvas", ctx.root, { res: 0.85 });
    const flash = ctx.div("cr-flash");
    flash.style.background = o.fim === "luz" ? `radial-gradient(circle at 50% 46%, #fff, ${light} 30%, ${mix(light, "#000000", 0.4)} 75%)` : "#000";

    const SEG = 2.2;
    const COUNT = 22;
    const segs = Array.from({ length: 200 }, (_, i) => ({
      shape: kind.rough ? Array.from({ length: 16 }, () => rng.range(-0.08, 0.1)) : null,
      lamp: i % 3 === 0 ? (i % 6 === 0 ? -1 : 1) : 0,
      ph: rng() * TAU,
      crystal: kind.crystal && rng() < 0.6 ? { side: rng.pick([-1, 1]), y: rng.range(-0.6, 0.6), s: rng.range(0.15, 0.35), hue: rng.pick([light, "#b48cff", "#7affc8"]) } : null,
      niche: kind.niche && i % 2 === 1
    }));

    let z = 0;
    let speed = 0;
    const { enter, exit } = ctx.timing;

    ctx.frame(({ dt, t, phase, p }) => {
      const { g, w, h } = cv;
      const k = dt / 1000;
      const target = 1.6 * o.velocidade * (phase === "out" ? 1 + p * 2.5 : 1);
      speed = lerp(speed, target, clamp(k * 1.4));
      z += speed * k;
      const F = h * 0.9;
      const bobAmp = o.balanco * h * 0.008;
      const step = z * 1.4;
      const cx = w / 2 + Math.sin(step * Math.PI) * bobAmp * 0.8;
      const cy = h / 2 + Math.abs(Math.cos(step * Math.PI)) * bobAmp * -1.2 + (kind.stairs ? h * 0.05 : 0);
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);

      const first = Math.floor(z / SEG);
      const W = 1.25;
      const H = 1.05;
      const project = (x, y, d) => [cx + (x * F) / d, cy + (y * F) / d];
      /* do mais longe para o mais perto */
      for ( let i = COUNT; i >= 0; i-- ) {
        const idx = first + i;
        const s = segs[((idx % segs.length) + segs.length) % segs.length];
        const d0 = idx * SEG - z;
        const d1 = d0 + SEG;
        if ( d1 <= 0.05 ) continue;
        const n0 = Math.max(0.05, d0);
        const fog = clamp(1 - d0 / (COUNT * SEG * 0.82));
        const flick = 0.75 + 0.25 * noise(t / 140 + s.ph * 10);
        const lampGlow = s.lamp ? 0.35 * flick : 0;
        const shade = (base, extra = 0) => mix("#000000", base, clamp(fog * (0.72 + extra)));
        const drop = kind.stairs ? 0.18 : 0;
        const y0f = H + (idx * drop) - z * drop / SEG;
        const y1f = y0f + drop;
        const quad = (pts, color) => {
          g.fillStyle = color;
          g.beginPath();
          pts.forEach(([x, y, d], j) => {
            const [px, py] = project(x, y, d);
            if ( j ) g.lineTo(px, py);
            else g.moveTo(px, py);
          });
          g.closePath();
          g.fill();
        };
        /* chão, teto e paredes */
        quad([[-W, y0f, n0], [W, y0f, n0], [W, y1f, d1], [-W, y1f, d1]], shade(kind.floor, lampGlow * 0.6));
        quad([[-W, -H, n0], [W, -H, n0], [W, -H, d1], [-W, -H, d1]], shade(kind.ceil, lampGlow * 0.3));
        quad([[-W, -H, n0], [-W, y0f, n0], [-W, y1f, d1], [-W, -H, d1]], shade(kind.wall, s.lamp === -1 ? lampGlow : lampGlow * 0.4));
        quad([[W, -H, n0], [W, y0f, n0], [W, y1f, d1], [W, -H, d1]], shade(kind.wall, s.lamp === 1 ? lampGlow : lampGlow * 0.4));
        if ( kind.stairs ) {
          /* degrau: a borda do degrau seguinte */
          quad([[-W, y1f - drop, d1], [W, y1f - drop, d1], [W, y1f, d1], [-W, y1f, d1]], shade(kind.mortar, 0.2));
        }
        /* juntas das pedras / painéis */
        g.strokeStyle = shade(kind.mortar, 0.6);
        g.lineWidth = Math.max(0.5, (F / n0) * 0.012);
        const rows = kind.neon ? 3 : 6;
        for ( let r = 1; r < rows; r++ ) {
          const yy = lerp(-H, y0f, r / rows);
          for ( const side of [-W, W] ) {
            const [ax, ay] = project(side, yy, n0);
            const [bx, by] = project(side, yy + (kind.stairs ? drop * (r / rows) : 0), d1);
            g.beginPath();
            g.moveTo(ax, ay);
            g.lineTo(bx, by);
            g.stroke();
          }
        }
        /* arco ou moldura na boca do segmento */
        const [lx, ty] = project(-W, -H, n0);
        const [rx, by] = project(W, y0f, n0);
        const rw = rx - lx;
        g.lineWidth = Math.max(1, rw * (kind.neon ? 0.02 : 0.045));
        g.strokeStyle = shade(kind.arch ? mix(kind.wall, "#ffffff", 0.08) : kind.mortar, 0.3);
        if ( kind.arch && idx % 2 === 0 ) {
          g.beginPath();
          g.moveTo(lx, by);
          g.lineTo(lx, ty + rw * 0.22);
          g.quadraticCurveTo(lx, ty, lx + rw * 0.22, ty);
          g.lineTo(rx - rw * 0.22, ty);
          g.quadraticCurveTo(rx, ty, rx, ty + rw * 0.22);
          g.lineTo(rx, by);
          g.stroke();
        }
        else if ( kind.neon ) {
          g.strokeRect(lx, ty, rw, by - ty);
          if ( idx % 2 === 0 ) {
            g.save();
            g.shadowColor = light;
            g.shadowBlur = 18 * fog;
            g.strokeStyle = mix("#000000", light, fog);
            g.lineWidth = Math.max(1, rw * 0.008);
            g.beginPath();
            const [a1, a2] = project(-W, -H * 0.2, n0);
            const [b1, b2] = project(-W, -H * 0.2, d1);
            g.moveTo(a1, a2);
            g.lineTo(b1, b2);
            const [c1, c2] = project(W, -H * 0.2, n0);
            const [e1, e2] = project(W, -H * 0.2, d1);
            g.moveTo(c1, c2);
            g.lineTo(e1, e2);
            g.stroke();
            g.restore();
          }
        }
        if ( s.niche ) {
          for ( const side of [-1, 1] ) {
            const [nx, ny] = project(side * W, -0.25, (n0 + d1) / 2);
            const nh = (F / ((n0 + d1) / 2)) * 0.32;
            g.fillStyle = shade("#0e0b08", 0.2);
            g.fillRect(nx - nh * 0.18 * side - nh * 0.1, ny - nh * 0.5, nh * 0.2, nh);
          }
        }
        if ( s.crystal ) {
          const c = s.crystal;
          const [qx, qy] = project(c.side * W * 0.98, c.y, (n0 + d1) / 2);
          const size = (F / ((n0 + d1) / 2)) * c.s;
          g.save();
          g.globalCompositeOperation = "lighter";
          const grd = g.createRadialGradient(qx, qy, 0, qx, qy, size * 1.6);
          grd.addColorStop(0, mix("#000000", c.hue, fog * 0.55));
          grd.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grd;
          g.fillRect(qx - size * 1.6, qy - size * 1.6, size * 3.2, size * 3.2);
          g.restore();
          g.fillStyle = mix("#000000", c.hue, fog * 0.9);
          g.beginPath();
          g.moveTo(qx, qy - size * 0.7);
          g.lineTo(qx + size * 0.2 * -c.side, qy);
          g.lineTo(qx, qy + size * 0.3);
          g.lineTo(qx - size * 0.15 * -c.side, qy);
          g.closePath();
          g.fill();
        }
        /* tochas, velas */
        if ( s.lamp && (kind.torch || kind.candle) ) {
          const side = s.lamp;
          const dm = (n0 + d1) / 2;
          const [tx, ty2] = project(side * W * 0.97, kind.candle ? 0.2 : -0.35, dm);
          const size = (F / dm) * (kind.candle ? 0.06 : 0.12);
          g.save();
          g.globalCompositeOperation = "lighter";
          const grd = g.createRadialGradient(tx, ty2, 0, tx, ty2, size * 14);
          grd.addColorStop(0, mix("#000000", light, fog * 0.5 * flick));
          grd.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grd;
          g.fillRect(tx - size * 14, ty2 - size * 14, size * 28, size * 28);
          for ( let f = 0; f < 3; f++ ) {
            const fy = ty2 - size * (0.3 + f * 0.45) - noise(t / 90 + f + s.ph) * size * 0.3;
            g.fillStyle = mix("#000000", f ? light : "#fff2c8", fog * (0.9 - f * 0.2));
            g.beginPath();
            g.ellipse(tx + (noise(t / 120 + f * 3) - 0.5) * size * 0.3, fy, size * (0.32 - f * 0.08), size * (0.6 - f * 0.12), 0, 0, TAU);
            g.fill();
          }
          g.restore();
          g.fillStyle = shade("#2a1a0c", 0.4);
          if ( kind.candle ) g.fillRect(tx - size * 0.25, ty2, size * 0.5, size * 1.4);
          else g.fillRect(tx - size * 0.12, ty2, size * 0.24, size * 1.6);
        }
      }
      /* vinheta */
      const vg = g.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,.75)");
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    });

    const veil = ctx.div("cr-veil");
    ctx.tween(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: enter, easing: "ease-out" });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      if ( o.fim === "luz" ) {
        ctx.tween(flash, [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(1.6)", offset: 0.6 }, { opacity: 1, transform: "scale(2)" }], { duration: exit, easing: "cubic-bezier(.6,0,.4,1)" });
      }
      else ctx.tween(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: exit * 0.7, easing: "ease-in" });
    });
  }
};
