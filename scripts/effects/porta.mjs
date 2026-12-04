/**
 * Porta rangendo: primeira pessoa, no escuro. A câmera chega perto devagar, a porta se abre
 * e a câmera atravessa para o corredor do outro lado. Cena 3D feita só com CSS.
 *
 * Unidade de medida: 1 = 1cqh (1% da altura da tela). O olho fica em y = 0, o chão em y = +bottom.
 */
import { easeInOut, lerp, makeRng, svgUrl } from "../art.mjs";
import { env } from "../env.mjs";

const VARIANTS = {
  madeira: "Porta de madeira (mansão)",
  dupla: "Porta dupla (mansão)",
  masmorra: "Porta de masmorra (arco de pedra)",
  grade: "Grade levadiça de ferro",
  cela: "Grade de cela (desliza)",
  scifi: "Porta sci-fi (duas folhas)",
  escotilha: "Escotilha em íris (sci-fi)",
  pedra: "Laje de pedra rúnica"
};

const DOORS = {
  madeira: { w: 36, h: 70, shape: "rect", open: "hinge", wall: "mansao" },
  dupla: { w: 58, h: 72, shape: "rect", open: "double", wall: "mansao" },
  masmorra: { w: 40, h: 72, shape: "arch", open: "hinge", wall: "pedra" },
  grade: { w: 56, h: 70, shape: "arch", open: "up", wall: "pedra" },
  cela: { w: 40, h: 68, shape: "rect", open: "slide", wall: "pedra" },
  scifi: { w: 52, h: 66, shape: "chamfer", open: "split", wall: "metal" },
  escotilha: { w: 58, h: 58, shape: "circle", open: "iris", wall: "metal" },
  pedra: { w: 50, h: 66, shape: "rect", open: "sink", wall: "pedra" }
};

const TINTS = {
  mansao: { light: "#ffcf8a", tint: "#6b5232", leak: "#ffb35c", far: "#3b2a18" },
  pedra: { light: "#ffb866", tint: "#3c4434", leak: "#ff9a3d", far: "#2a2014" },
  metal: { light: "#9fdcff", tint: "#24384a", leak: "#7fd4ff", far: "#0c2233" }
};

const WALL = 480;
const WALL_H = 200;
const DEPTH = 260;
const PERSPECTIVE = 90;

const unit = n => `${n.toFixed(2)}cqh`;

/* ---------- texturas (SVG em data-URI, geradas com a semente) ---------- */

function stoneTile(rng, { base = [58, 54, 48], spread = 14, mortar = "#15130f" } = {}) {
  const W = 120;
  const H = 120;
  const rows = 5;
  const rh = H / rows;
  let s = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><rect width='${W}' height='${H}' fill='${mortar}'/>`;
  for ( let r = 0; r < rows; r++ ) {
    const off = r % 2 ? -rng.range(18, 32) : 0;
    let x = off;
    while ( x < W ) {
      const bw = rng.range(28, 46);
      const k = rng.range(-spread, spread);
      const c = base.map(v => Math.round(Math.max(0, v + k + rng.range(-4, 4))));
      const y = r * rh;
      const draw = (xx) => {
        s += `<rect x='${(xx + 1.2).toFixed(1)}' y='${(y + 1.2).toFixed(1)}' width='${(bw - 2.4).toFixed(1)}' height='${(rh - 2.4).toFixed(1)}' rx='2' fill='rgb(${c.join(",")})'/>`;
        s += `<rect x='${(xx + 1.2).toFixed(1)}' y='${(y + 1.2).toFixed(1)}' width='${(bw - 2.4).toFixed(1)}' height='2' fill='rgba(255,255,255,.06)'/>`;
        s += `<rect x='${(xx + 1.2).toFixed(1)}' y='${(y + rh - 3.6).toFixed(1)}' width='${(bw - 2.4).toFixed(1)}' height='2.4' fill='rgba(0,0,0,.25)'/>`;
      };
      draw(x);
      if ( x + bw > W ) draw(x - W);
      if ( x < 0 ) draw(x + W);
      x += bw;
    }
  }
  return `${s}</svg>`;
}

function metalTile() {
  return "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='90' viewBox='0 0 120 90'>"
    + "<rect width='120' height='90' fill='#1c232b'/>"
    + "<rect x='2' y='2' width='56' height='40' rx='2' fill='#26303a'/><rect x='62' y='2' width='56' height='40' rx='2' fill='#222b34'/>"
    + "<rect x='2' y='46' width='116' height='42' rx='2' fill='#242d36'/>"
    + "<rect x='2' y='2' width='56' height='1.5' fill='rgba(255,255,255,.08)'/><rect x='62' y='2' width='56' height='1.5' fill='rgba(255,255,255,.08)'/>"
    + "<rect x='2' y='46' width='116' height='1.5' fill='rgba(255,255,255,.08)'/>"
    + "<g fill='#11161b'><circle cx='6' cy='6' r='1.4'/><circle cx='54' cy='6' r='1.4'/><circle cx='66' cy='6' r='1.4'/><circle cx='114' cy='6' r='1.4'/>"
    + "<circle cx='6' cy='84' r='1.4'/><circle cx='114' cy='84' r='1.4'/></g>"
    + "<rect x='14' y='60' width='40' height='3' rx='1.5' fill='#0f141a'/><rect x='14' y='66' width='40' height='3' rx='1.5' fill='#0f141a'/><rect x='14' y='72' width='40' height='3' rx='1.5' fill='#0f141a'/>"
    + "</svg>";
}

function wallpaperTile() {
  return "<svg xmlns='http://www.w3.org/2000/svg' width='60' height='90' viewBox='0 0 60 90'>"
    + "<rect width='60' height='90' fill='#2a2a1f'/><rect width='4' height='90' fill='#23231a'/><rect x='30' width='1.5' height='90' fill='#323224'/>"
    + "<g fill='#34331f' opacity='.9'><path d='M45 14c4 6 4 10 0 16c-4-6-4-10 0-16z'/><path d='M45 22c6 1 9 3 10 6c-6 0-9-2-10-6zM45 22c-6 1-9 3-10 6c6 0 9-2 10-6z'/>"
    + "<path d='M15 59c4 6 4 10 0 16c-4-6-4-10 0-16z'/><path d='M15 67c6 1 9 3 10 6c-6 0-9-2-10-6zM15 67c-6 1-9 3-10 6c6 0 9-2 10-6z'/></g>"
    + "</svg>";
}

const GRAIN = svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/>"
  + "<feColorMatrix type='matrix' values='.33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 0 .22'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>");

/* ---------- formas do vão ---------- */

function holePath(shape, x0, y0, w, h) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  if ( shape === "arch" ) {
    const r = w / 2;
    return `M${x0} ${y1}V${y0 + r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1}Z`;
  }
  if ( shape === "chamfer" ) {
    const c = Math.min(w, h) * 0.14;
    return `M${x0 + c} ${y0}H${x1 - c}L${x1} ${y0 + c}V${y1}H${x0}V${y0 + c}Z`;
  }
  if ( shape === "circle" ) {
    const r = w / 2;
    const cx = x0 + r;
    const cy = y0 + r;
    return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
  }
  return `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
}

function holeRadius(shape, w) {
  if ( shape === "arch" ) return `${unit(w / 2)} ${unit(w / 2)} 0 0 / ${unit(w / 2)} ${unit(w / 2)} 0 0`;
  if ( shape === "circle" ) return "50%";
  return "0";
}

export default {
  id: "porta",
  label: "Porta rangendo",
  group: "Portas e portais",
  icon: "fa-solid fa-door-closed",
  hint: "Horror de sobrevivência em primeira pessoa: escuro, a câmera se aproxima, a porta range e a câmera atravessa. Oito portas diferentes, com o som de porta do próprio Foundry.",
  caption: "cinema",
  timing: o => ({ enter: 1800, exit: o.variante === "scifi" ? 3600 : o.variante === "escotilha" ? 4000 : 4600 }),
  defaults: { duracao: 9, posicao: "canto", corTexto: "#d9d2c0", subtitulo: "", titulo: "" },
  fields: [
    { key: "variante", type: "select", label: "Porta", choices: VARIANTS, default: "madeira" },
    {
      key: "somPorta", type: "select", label: "Som da porta abrindo",
      choices: () => ({ auto: "Automático (combina com a porta)", nenhum: "Sem som", ...env.doorSoundChoices() }),
      default: "auto",
      hint: "Os sons de porta que já vêm com o Foundry. Toca quando a porta começa a abrir."
    },
    { key: "escuridao", type: "number", label: "Escuridão", min: 0, max: 1, step: 0.05, default: 0.7 },
    { key: "granulado", type: "boolean", label: "Granulado de filme", default: true },
    { key: "susto", type: "boolean", label: "A porta estremece uma vez enquanto espera", default: true },
    { key: "luzAlem", type: "color", label: "Luz do outro lado", default: "#ffb35c" }
  ],

  build(ctx, o) {
    const d = DOORS[o.variante] ?? DOORS.madeira;
    const tint = TINTS[d.wall];
    const rng = makeRng(ctx.seed ^ 0x5eed);
    const { root } = ctx;
    const bottom = d.shape === "circle" ? 40 : d.h * 0.58;
    const top = bottom - d.h;
    const x0 = -d.w / 2;

    ctx.vars({
      "--pt-light": tint.light,
      "--pt-tint": tint.tint,
      "--pt-leak": o.luzAlem,
      "--pt-far": tint.far,
      "--pt-dark": o.escuridao,
      "--pt-grain": GRAIN,
      "--pt-persp": unit(PERSPECTIVE)
    });
    root.classList.add(`pt-wall-${d.wall}`, `pt-v-${o.variante}`);

    /* Só o corredor e a folha da porta são 3D. A parede e a moldura ficam numa camada 2D por cima,
       escalada em sincronia com a câmera (um plano em z = 0 projeta exatamente como scale(P / (P - Z))).
       Planos 3D enormes saem cortados no Chrome, e a camada 2D ainda tapa o corredor sem depender
       da ordenação 3D. */
    const shake = ctx.div("pt-shake");
    const scene = ctx.div("pt-scene", shake);
    const world = ctx.div("pt-world", scene);
    const flat = ctx.div("pt-flat", shake);

    const plane = (cls, { w, h, x = 0, y = 0, z = 0, rx = 0, ry = 0 }, parent = world) => {
      const el = ctx.div(`pt-plane ${cls}`, parent);
      el.style.width = unit(w);
      el.style.height = unit(h);
      el.style.transform = `translate3d(${unit(x - w / 2)}, ${unit(y - h / 2)}, ${unit(z)}) rotateX(${rx}deg) rotateY(${ry}deg)`;
      return el;
    };
    const box = (cls, x, y, w, h, parent = flat) => {
      const el = ctx.div(cls, parent);
      el.style.left = unit(x);
      el.style.top = unit(y);
      el.style.width = unit(w);
      el.style.height = unit(h);
      return el;
    };

    /* texturas */
    const textures = {
      mansao: { wall: svgUrl(wallpaperTile()), wallSize: "9cqh 13.5cqh", floor: "wood" },
      pedra: { wall: svgUrl(stoneTile(rng)), wallSize: "26cqh 26cqh", floor: "stone" },
      metal: { wall: svgUrl(metalTile()), wallSize: "24cqh 18cqh", floor: "metal" }
    }[d.wall];
    ctx.vars({ "--pt-wall-img": textures.wall, "--pt-wall-size": textures.wallSize });
    if ( d.wall === "pedra" ) ctx.vars({ "--pt-floor-img": svgUrl(stoneTile(rng, { base: [44, 41, 37], spread: 10 })) });

    /* corredor do outro lado (começa um pouco atrás da parede) */
    const cw = Math.max(d.w * 1.5, 52);
    const ch = d.h * 1.2;
    const zc = -DEPTH / 2 - 1;
    plane("pt-in pt-in-floor", { w: cw, h: DEPTH, x: 0, y: bottom, z: zc, rx: 90 });
    plane("pt-in pt-in-ceil", { w: cw, h: DEPTH, x: 0, y: bottom - ch, z: zc, rx: 90 });
    plane("pt-in pt-in-side", { w: DEPTH, h: ch, x: -cw / 2, y: bottom - ch / 2, z: zc, ry: 90 });
    plane("pt-in pt-in-side", { w: DEPTH, h: ch, x: cw / 2, y: bottom - ch / 2, z: zc, ry: 90 });
    plane("pt-in-end", { w: cw, h: ch, x: 0, y: bottom - ch / 2, z: -DEPTH - 1 });

    /* chão do lado de cá */
    plane(`pt-floor pt-floor--${textures.floor}`, { w: 240, h: 130, x: 0, y: bottom, z: 65, rx: 90 });

    /* a porta (3D, logo atrás da parede) */
    const parts = buildDoor(ctx, plane, d, { x0, top, bottom, z: -0.6, o, rng });

    /* camada 2D: luz vazando, parede com o vão recortado, moldura */
    const leak = d.open === "hinge" || d.open === "double" ? box("pt-leak", -d.w * 0.48, bottom - 1.1, d.w * 0.96, 1.2) : null;
    const wallTop = bottom - WALL_H;
    const hx = WALL / 2 + x0;
    const hy = top - wallTop;
    const mask = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${WALL} ${WALL_H}' preserveAspectRatio='none'>`
      + `<path fill-rule='evenodd' d='M0 0H${WALL}V${WALL_H}H0Z${holePath(d.shape, hx, hy, d.w, d.h)}'/></svg>`);
    const wall = box("pt-wall", -WALL / 2, wallTop, WALL, WALL_H);
    wall.style.setProperty("-webkit-mask-image", mask);
    wall.style.setProperty("mask-image", mask);
    if ( d.wall === "mansao" ) ctx.div("pt-wainscot", wall);
    if ( d.wall === "metal" ) ctx.div("pt-wall-strip", wall);
    box("pt-frame", -WALL / 2, wallTop, WALL, WALL_H).append(frameSVG(ctx, d, hx, hy, o));
    parts.status = flat.querySelector(".pt-status");

    /* camadas por cima de tudo */
    const light = ctx.div("pt-light");
    ctx.div("pt-tintlayer");
    if ( o.granulado ) ctx.div("pt-grainlayer");
    const black = ctx.div("pt-black");

    /* ---------- câmera (conduzida quadro a quadro) ---------- */
    const { enter, hold, exit, infinite } = ctx.timing;
    const Z_START = -78;
    const Z_NEAR = -44;
    const Z_DOOR = -12;
    const Z_END = PERSPECTIVE + 120;
    let zNow = Z_START;
    let zOutFrom = Z_DOOR;
    let phaseStart = 0;
    const zAt = (phase, p) => {
      if ( phase === "in" ) return lerp(Z_START, Z_NEAR, easeInOut(p));
      if ( phase === "hold" ) {
        if ( infinite ) return lerp(Z_NEAR, Z_DOOR, 1 - Math.exp(-(ctx.now() - phaseStart) / 9000));
        return lerp(Z_NEAR, Z_DOOR, easeInOut(p));
      }
      if ( p < 0.3 ) return lerp(zOutFrom, -4, easeInOut(p / 0.3));
      const q = (p - 0.3) / 0.7;
      return lerp(-4, Z_END, q * q);
    };
    const place = z => {
      world.style.transform = `translateZ(${unit(z)})`;
      const gap = PERSPECTIVE - z;
      if ( gap > 1.5 ) {
        flat.style.visibility = "";
        flat.style.transform = `scale(${(PERSPECTIVE / gap).toFixed(4)})`;
      }
      else flat.style.visibility = "hidden";
    };
    place(Z_START);
    ctx.frame(({ phase, p }) => {
      zNow = zAt(phase, p);
      place(zNow);
    });
    ctx.tween(black, [{ opacity: 1 }, { opacity: 0 }], { duration: enter * 0.85, easing: "ease-in" });

    ctx.onPhase(phase => {
      phaseStart = ctx.now();
      if ( phase === "hold" && o.susto && (infinite || hold > 2600) ) {
        ctx.after(infinite ? 3800 : hold * 0.55, () => shudder(ctx, parts, light, d));
      }
      if ( phase === "out" ) {
        zOutFrom = zNow;
        const soundAt = d.open === "split" || d.open === "iris" ? 0.16 : 0.05;
        ctx.after(exit * soundAt, () => {
          const src = o.somPorta === "nenhum" ? null : ctx.env.doorSound?.(o.somPorta, o.variante);
          if ( src ) ctx.sound(src);
        });
        openDoor(ctx, parts, d, exit);
        if ( leak ) ctx.tween(leak, [{ opacity: 0.75 }, { opacity: 0 }], { duration: exit * 0.3 });
        ctx.tween(black, [{ opacity: 0 }, { opacity: 0, offset: 0.74 }, { opacity: 1 }], { duration: exit, easing: "ease-in" });
      }
    });
  }
};

/* ---------- moldura ---------- */

function frameSVG(ctx, d, hx, hy, o) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${WALL} ${WALL_H}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.classList.add("pt-frame-svg");
  const F = d.wall === "metal" ? 4.5 : 3.2;
  const inner = holePath(d.shape, hx, hy, d.w, d.h);
  const outerH = d.shape === "circle" ? d.h + F * 2 : d.h + F;
  const outer = holePath(d.shape, hx - F, hy - F, d.w + F * 2, outerH);
  const fill = { mansao: "url(#ptWood)", pedra: "url(#ptStone)", metal: "url(#ptMetal)" }[d.wall];
  let extra = "";
  if ( d.wall === "metal" ) {
    const stripes = d.shape === "circle"
      ? `<circle cx='${hx + d.w / 2}' cy='${hy + d.h / 2}' r='${d.w / 2 + F * 0.55}' fill='none' stroke='url(#ptHaz)' stroke-width='${F * 0.5}'/>`
      : `<path d='${outer}' fill='none' stroke='url(#ptHaz)' stroke-width='1.2' transform='translate(0 0)'/>`;
    extra += stripes;
    extra += `<rect class='pt-status' x='${hx + d.w + F + 1.6}' y='${hy + d.h * 0.42}' width='2.2' height='7' rx='0.6'/>`;
  }
  if ( d.shape === "arch" ) {
    const cx = hx + d.w / 2;
    extra += `<path d='M${cx - 2.6} ${hy - F - 1}L${cx + 2.6} ${hy - F - 1}L${cx + 1.8} ${hy + 3.4}L${cx - 1.8} ${hy + 3.4}Z' fill='#5a5246' stroke='#1a1712' stroke-width='.3'/>`;
    const r = d.w / 2 + F / 2;
    for ( let i = 1; i < 9; i++ ) {
      const a = Math.PI + (i / 9) * Math.PI;
      const x1 = cx + Math.cos(a) * (d.w / 2);
      const y1 = hy + d.w / 2 + Math.sin(a) * (d.w / 2);
      const x2 = cx + Math.cos(a) * (d.w / 2 + F);
      const y2 = hy + d.w / 2 + Math.sin(a) * (d.w / 2 + F);
      extra += `<path d='M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}' stroke='#17140f' stroke-width='.35'/>`;
    }
    void r;
  }
  svg.innerHTML = "<defs>"
    + "<linearGradient id='ptWood' x1='0' x2='1'><stop offset='0' stop-color='#2d1a0d'/><stop offset='.5' stop-color='#4a2e18'/><stop offset='1' stop-color='#26160b'/></linearGradient>"
    + "<linearGradient id='ptStone' x1='0' x2='0' y1='0' y2='1'><stop offset='0' stop-color='#5c564c'/><stop offset='1' stop-color='#3a352e'/></linearGradient>"
    + "<linearGradient id='ptMetal' x1='0' x2='1'><stop offset='0' stop-color='#3a4652'/><stop offset='.5' stop-color='#5d6c7a'/><stop offset='1' stop-color='#2b343e'/></linearGradient>"
    + "<pattern id='ptHaz' width='3' height='3' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='3' height='3' fill='#1a1a1a'/><rect width='1.5' height='3' fill='#d8a21c'/></pattern>"
    + "</defs>"
    + `<path fill-rule='evenodd' d='${outer}${inner}' fill='${fill}' stroke='rgba(0,0,0,.6)' stroke-width='.4'/>`
    + extra;
  void o;
  return svg;
}

/* ---------- folhas da porta ---------- */

function buildDoor(ctx, plane, d, { x0, top, bottom, z, o, rng }) {
  const parts = { leaves: [], clip: null, status: null };
  const holder = (w, h, x, y, origin = "50% 50%") => {
    const pos = plane("pt-leafpos", { w, h, x, y, z });
    const leaf = ctx.div("pt-leaf", pos);
    leaf.style.transformOrigin = origin;
    return leaf;
  };

  if ( d.open === "hinge" ) {
    const leaf = holder(d.w + 0.6, d.h + 0.3, 0, top + d.h / 2, "0% 50%");
    leaf.classList.add(d.wall === "pedra" ? "pt-plank" : "pt-wood");
    if ( d.shape === "arch" ) leaf.style.borderRadius = holeRadius("arch", d.w + 0.6);
    decorateLeaf(ctx, leaf, d, "l", rng);
    parts.leaves.push({ el: leaf, side: "l" });
    return parts;
  }

  if ( d.open === "double" ) {
    const w = d.w / 2 + 0.3;
    const l = holder(w, d.h + 0.3, -d.w / 4, top + d.h / 2, "0% 50%");
    const r = holder(w, d.h + 0.3, d.w / 4, top + d.h / 2, "100% 50%");
    l.classList.add("pt-wood");
    r.classList.add("pt-wood");
    decorateLeaf(ctx, l, d, "l", rng);
    decorateLeaf(ctx, r, d, "r", rng);
    parts.leaves.push({ el: l, side: "l" }, { el: r, side: "r" });
    return parts;
  }

  /* portas que deslizam ficam recortadas no formato do vão */
  const clipPos = plane("pt-clip", { w: d.w, h: d.h, x: 0, y: top + d.h / 2, z });
  clipPos.style.borderRadius = holeRadius(d.shape, d.w);
  if ( d.shape === "chamfer" ) {
    const c = (Math.min(d.w, d.h) * 0.14 / d.w) * 100;
    const cy = (Math.min(d.w, d.h) * 0.14 / d.h) * 100;
    clipPos.style.clipPath = `polygon(${c}% 0, ${100 - c}% 0, 100% ${cy}%, 100% 100%, 0 100%, 0 ${cy}%)`;
  }
  parts.clip = clipPos;

  if ( d.open === "up" ) {
    const g = ctx.div("pt-leaf pt-portcullis", clipPos);
    ctx.div("pt-bars", g);
    ctx.div("pt-spikes", g);
    parts.leaves.push({ el: g });
  }
  else if ( d.open === "slide" ) {
    const g = ctx.div("pt-leaf pt-cellbars", clipPos);
    ctx.div("pt-lockbox", g);
    parts.leaves.push({ el: g });
  }
  else if ( d.open === "split" ) {
    const l = ctx.div("pt-leaf pt-sci pt-sci--l", clipPos);
    const r = ctx.div("pt-leaf pt-sci pt-sci--r", clipPos);
    ctx.div("pt-sci-light", l);
    ctx.div("pt-sci-light", r);
    parts.leaves.push({ el: l, side: "l" }, { el: r, side: "r" });
  }
  else if ( d.open === "iris" ) {
    const iris = ctx.div("pt-leaf pt-iris", clipPos);
    for ( let k = 0; k < 6; k++ ) {
      const wrap = ctx.div("pt-blade-wrap", iris);
      wrap.style.transform = `rotate(${k * 60}deg)`;
      parts.leaves.push({ el: ctx.div("pt-blade", wrap) });
    }
    ctx.div("pt-iris-hub", iris);
    parts.iris = iris;
  }
  else if ( d.open === "sink" ) {
    const slab = ctx.div("pt-leaf pt-slab", clipPos);
    slab.append(runesSVG(rng));
    parts.leaves.push({ el: slab });
  }
  void bottom;
  void x0;
  void o;
  return parts;
}

function decorateLeaf(ctx, leaf, d, side, rng) {
  if ( d.wall === "mansao" ) {
    const grid = ctx.div("pt-panels", leaf);
    const rows = d.open === "double" ? 3 : 3;
    const cols = d.open === "double" ? 1 : 2;
    for ( let i = 0; i < rows * cols; i++ ) ctx.div(i < cols && d.open !== "double" ? "pt-panel pt-panel--short" : "pt-panel", grid);
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    const knob = ctx.div(`pt-knob pt-knob--${side === "l" ? "r" : "l"}`, leaf);
    ctx.div("pt-keyhole", knob);
  }
  else {
    for ( const y of [14, 50, 84] ) {
      const band = ctx.div("pt-band", leaf);
      band.style.top = `${y}%`;
    }
    const ring = ctx.div("pt-ring", leaf);
    ring.style.top = `${rng.range(50, 56)}%`;
    ctx.div("pt-peep", leaf);
  }
}

function runesSVG(rng) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 130");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.classList.add("pt-runes");
  let paths = "<rect x='8' y='8' width='84' height='114' rx='3' fill='none' stroke='currentColor' stroke-width='.8' opacity='.55'/>";
  paths += "<circle cx='50' cy='52' r='22' fill='none' stroke='currentColor' stroke-width='1.2'/><circle cx='50' cy='52' r='17' fill='none' stroke='currentColor' stroke-width='.6' stroke-dasharray='2 2.5'/>";
  const glyph = (cx, cy, s) => {
    let p = "";
    const n = rng.int(2, 4);
    for ( let i = 0; i < n; i++ ) {
      const a = [rng.range(-1, 1), rng.range(-1, 1)];
      const b = [rng.range(-1, 1), rng.range(-1, 1)];
      p += `M${(cx + a[0] * s).toFixed(1)} ${(cy + a[1] * s).toFixed(1)}L${(cx + b[0] * s).toFixed(1)} ${(cy + b[1] * s).toFixed(1)}`;
    }
    return `<path d='${p}' fill='none' stroke='currentColor' stroke-width='1.1' stroke-linecap='round'/>`;
  };
  paths += glyph(50, 52, 9);
  for ( let i = 0; i < 8; i++ ) {
    const a = (i / 8) * Math.PI * 2;
    paths += glyph(50 + Math.cos(a) * 30, 52 + Math.sin(a) * 30, 3.2);
  }
  for ( let i = 0; i < 6; i++ ) paths += glyph(20 + i * 12, 100, 3.6);
  for ( let i = 0; i < 6; i++ ) paths += glyph(20 + i * 12, 113, 3);
  svg.innerHTML = paths;
  return svg;
}

/* ---------- animações ---------- */

function shudder(ctx, parts, light, d) {
  ctx.tween(light, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1.15 }, { opacity: 0.8 }, { opacity: 1 }], { duration: 700, fill: "none" });
  for ( const { el, side } of parts.leaves ) {
    if ( d.open === "hinge" || d.open === "double" ) {
      const s = side === "r" ? -1 : 1;
      el.animate([
        { transform: "rotateY(0deg)" }, { transform: `rotateY(${2.2 * s}deg)` }, { transform: "rotateY(0deg)" },
        { transform: `rotateY(${1.2 * s}deg)` }, { transform: "rotateY(0deg)" }
      ], { duration: 520, easing: "ease-out" });
    }
    else {
      el.animate([
        { translate: "0 0" }, { translate: "0.3cqh -0.2cqh" }, { translate: "-0.3cqh 0.1cqh" }, { translate: "0.2cqh 0" }, { translate: "0 0" }
      ], { duration: 420 });
    }
  }
}

function openDoor(ctx, parts, d, exit) {
  const ease = "cubic-bezier(.55,.05,.35,1)";
  if ( d.open === "hinge" || d.open === "double" ) {
    for ( const { el, side } of parts.leaves ) {
      const s = side === "r" ? -1 : 1;
      ctx.tween(el, [
        { transform: "rotateY(0deg)" },
        { transform: `rotateY(${7 * s}deg)`, offset: 0.1 },
        { transform: `rotateY(${9 * s}deg)`, offset: 0.2 },
        { transform: `rotateY(${100 * s}deg)`, offset: 0.62 },
        { transform: `rotateY(${104 * s}deg)` }
      ], { duration: exit, easing: ease });
    }
    return;
  }
  if ( d.open === "up" ) {
    ctx.tween(parts.leaves[0].el, [
      { transform: "translateY(0)" }, { transform: "translateY(-6%)", offset: 0.14 }, { transform: "translateY(-6%)", offset: 0.2 },
      { transform: "translateY(-38%)", offset: 0.38 }, { transform: "translateY(-40%)", offset: 0.43 }, { transform: "translateY(-104%)", offset: 0.68 },
      { transform: "translateY(-104%)" }
    ], { duration: exit, easing: "linear" });
    return;
  }
  if ( d.open === "slide" ) {
    ctx.tween(parts.leaves[0].el, [
      { transform: "translateX(0)" }, { transform: "translateX(3%)", offset: 0.1 }, { transform: "translateX(3%)", offset: 0.18 },
      { transform: "translateX(104%)", offset: 0.6 }, { transform: "translateX(104%)" }
    ], { duration: exit, easing: ease });
    return;
  }
  if ( d.open === "split" ) {
    parts.status?.classList.add("is-open");
    for ( const { el, side } of parts.leaves ) {
      const s = side === "r" ? 1 : -1;
      ctx.tween(el, [
        { transform: "translateX(0)" }, { transform: "translateX(0)", offset: 0.14 }, { transform: `translateX(${s * 1.5}%)`, offset: 0.18 },
        { transform: `translateX(${s * 1.5}%)`, offset: 0.24 }, { transform: `translateX(${s * 64}%)`, offset: 0.42 }, { transform: `translateX(${s * 64}%)` }
      ], { duration: exit, easing: "cubic-bezier(.7,0,.2,1)" });
    }
    return;
  }
  if ( d.open === "iris" ) {
    parts.status?.classList.add("is-open");
    ctx.tween(parts.iris, [{ transform: "rotate(0deg)" }, { transform: "rotate(0deg)", offset: 0.14 }, { transform: "rotate(32deg)", offset: 0.5 }, { transform: "rotate(32deg)" }], {
      duration: exit, easing: "cubic-bezier(.6,0,.3,1)"
    });
    for ( const { el } of parts.leaves ) {
      ctx.tween(el, [{ transform: "translateY(0)" }, { transform: "translateY(0)", offset: 0.14 }, { transform: "translateY(-56%)", offset: 0.5 }, { transform: "translateY(-56%)" }], {
        duration: exit, easing: "cubic-bezier(.6,0,.3,1)"
      });
    }
    return;
  }
  if ( d.open === "sink" ) {
    const slab = parts.leaves[0].el;
    slab.classList.add("is-awake");
    ctx.tween(slab, [
      { transform: "translateY(0)" }, { transform: "translateY(0)", offset: 0.12 },
      { transform: "translateY(0.6%)", offset: 0.16 }, { transform: "translateY(0.2%)", offset: 0.18 },
      { transform: "translateY(103%)", offset: 0.6 }, { transform: "translateY(103%)" }
    ], { duration: exit, easing: "cubic-bezier(.5,0,.6,1)" });
    ctx.root.querySelector(".pt-shake")?.animate([
      { translate: "0 0" }, { translate: "0.25cqh 0.2cqh" }, { translate: "-0.25cqh -0.1cqh" }, { translate: "0.2cqh 0.15cqh" }, { translate: "0 0" }
    ], { duration: 160, iterations: Math.max(1, Math.round((exit * 0.45) / 160)), delay: exit * 0.16 });
  }
}
