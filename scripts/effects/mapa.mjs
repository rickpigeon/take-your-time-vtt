/**
 * Viagem no mapa: um mapa (gerado ou a imagem do mestre) se desenrola na mesa e a rota vai
 * sendo traçada da origem ao destino, com um marcador andando por ela.
 */
import { TAU, blobPath, clamp, easeInOut, makeRng, openCurve, uid } from "../art.mjs";

const STYLES = {
  pergaminho: { label: "Pergaminho", paper: ["#efdcae", "#c9a467"], ink: "#4a3320", land: "#f3e4bf", sea: "#dcc596", route: "#8a1c12" },
  antigo: { label: "Antigo, queimado nas bordas", paper: ["#d9b77e", "#7a4f22"], ink: "#33200d", land: "#e2c38c", sea: "#c9a56a", route: "#6b0f0a" },
  noturno: { label: "Carta noturna", paper: ["#1c2840", "#0a1020"], ink: "#b9c9e6", land: "#243556", sea: "#18233a", route: "#ffcf6a" },
  jade: { label: "Seda verde", paper: ["#cfe0c8", "#7f9c7a"], ink: "#1f3a2a", land: "#e2eedb", sea: "#b7cdb0", route: "#9a2a1a" }
};

const ROUTES = { tracejado: "Tracejada", linha: "Linha contínua", pegadas: "Pegadas", pontilhado: "Pontilhada" };
const MARKERS = { ponto: "Alfinete", navio: "Navio", carroca: "Carroça", nenhum: "Nenhum" };

export default {
  id: "mapa",
  label: "Viagem no mapa",
  group: "Viagem",
  icon: "fa-solid fa-map-location-dot",
  hint: "O mapa se desenrola e a rota é traçada da origem ao destino. Use um mapa gerado ou a imagem do seu mundo.",
  caption: "pergaminho",
  timing: { enter: 1600, exit: 1300 },
  defaults: { duracao: 10, titulo: "", subtitulo: "", posicao: "topo", corTexto: "#3a230f", fonte: "\"Amiri\", \"Palatino Linotype\", Georgia, serif" },
  fields: [
    { key: "origem", type: "text", label: "Origem", max: 60, default: "Porto Velho" },
    { key: "destino", type: "text", label: "Destino", max: 60, default: "Fortaleza do Norte" },
    { key: "estilo", type: "select", label: "Estilo do mapa", choices: Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, v.label])), default: "pergaminho" },
    { key: "rota", type: "select", label: "Traço da rota", choices: ROUTES, default: "tracejado" },
    { key: "marcador", type: "select", label: "Marcador", choices: MARKERS, default: "ponto" },
    { key: "imagem", type: "image", label: "Imagem do mapa (opcional)", default: "", hint: "Com imagem, o terreno gerado sai e a rota é desenhada por cima dela." },
    { key: "corRota", type: "color", optional: true, label: "Cor da rota", default: "", sample: o => (STYLES[o.estilo] ?? STYLES.pergaminho).route },
    { key: "bussola", type: "boolean", label: "Rosa dos ventos", default: true }
  ],

  build(ctx, o) {
    const st = STYLES[o.estilo] ?? STYLES.pergaminho;
    const rng = makeRng(ctx.seed ^ 0x3a9);
    const id = uid("mp");
    const routeColor = o.corRota || st.route;
    ctx.vars({ "--mp-paper0": st.paper[0], "--mp-paper1": st.paper[1], "--mp-ink": st.ink, "--mp-route": routeColor });
    ctx.root.classList.add(`mp-${o.estilo}`);
    ctx.div("mp-table");
    const map = ctx.div("mp-map");
    ctx.div("mp-paper", map);
    if ( o.imagem ) ctx.img(o.imagem, "mp-img", map);

    /* pontos da viagem */
    const A = [rng.range(230, 400), rng.range(300, 640)];
    const B = [rng.range(1200, 1380), rng.range(260, 640)];
    const mids = [0.28, 0.52, 0.76].map(t => [A[0] + (B[0] - A[0]) * t + rng.range(-40, 40), A[1] + (B[1] - A[1]) * t + rng.range(-150, 150)]);
    const routeD = openCurve([A, ...mids, B]);

    let land = "";
    if ( !o.imagem ) {
      const blobs = [
        [A[0] + rng.range(-40, 60), A[1] + rng.range(-40, 40), rng.range(250, 330)],
        [B[0] + rng.range(-60, 40), B[1] + rng.range(-40, 40), rng.range(230, 310)]
      ];
      if ( rng() < 0.7 ) blobs.push([mids[1][0], mids[1][1] + rng.range(-60, 60), rng.range(150, 230)]);
      for ( let i = 0; i < rng.int(2, 4); i++ ) blobs.push([rng.range(200, 1400), rng.pick([rng.range(60, 160), rng.range(760, 860)]), rng.range(50, 110)]);
      const shapes = blobs.map(([x, y, r]) => blobPath(rng, x, y, r, { points: 22, rough: 0.42, sx: 1.25, sy: 0.85 }));
      for ( const w of [46, 30, 16] ) land += shapes.map(d => `<path d="${d}" fill="none" stroke="${st.ink}" stroke-opacity=".09" stroke-width="${w}" stroke-linejoin="round"/>`).join("");
      land += shapes.map(d => `<path d="${d}" fill="${st.land}" stroke="${st.ink}" stroke-width="2.6" stroke-linejoin="round"/>`).join("");
      /* montanhas e florestas, só dentro das terras grandes */
      const inside = () => {
        const [x, y, r] = rng.pick(blobs.slice(0, 3));
        const a = rng() * TAU;
        const d = Math.sqrt(rng()) * r * 0.62;
        return [x + Math.cos(a) * d * 1.2, y + Math.sin(a) * d * 0.75];
      };
      let marks = "";
      for ( let i = 0; i < 20; i++ ) {
        const [x, y] = inside();
        const s = rng.range(14, 24);
        marks += `<path d="M${x - s} ${y}L${x} ${y - s * 1.3}L${x + s} ${y}" fill="none" stroke="${st.ink}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x} ${y - s * 1.3}L${x + s} ${y}L${x + s * 0.2} ${y}Z" fill="${st.ink}" opacity=".35"/>`;
      }
      for ( let i = 0; i < 9; i++ ) {
        const [cx, cy] = inside();
        for ( let k = 0; k < rng.int(4, 8); k++ ) {
          const x = cx + rng.range(-34, 34);
          const y = cy + rng.range(-20, 20);
          marks += `<path d="M${x} ${y + 9}V${y + 2}" stroke="${st.ink}" stroke-width="1.6"/><circle cx="${x}" cy="${y - 2}" r="${rng.range(5, 7).toFixed(1)}" fill="${st.land}" stroke="${st.ink}" stroke-width="1.6"/>`;
        }
      }
      /* ondas no mar */
      for ( let i = 0; i < 16; i++ ) {
        const x = rng.range(80, 1520);
        const y = rng.range(60, 860);
        marks += `<path d="M${x} ${y}q8 -7 16 0t16 0" fill="none" stroke="${st.ink}" stroke-opacity=".35" stroke-width="1.5"/>`;
      }
      land += marks;
    }

    let compass = "";
    if ( o.bussola ) {
      const cx = 1480;
      const cy = B[1] > 450 ? 130 : 770;
      compass = `<g transform="translate(${cx} ${cy})" class="mp-compass"><circle r="62" fill="none" stroke="${st.ink}" stroke-width="1.5"/><circle r="54" fill="none" stroke="${st.ink}" stroke-width=".8" stroke-dasharray="2 4"/>
        <path d="M0 -74L9 -9L0 0Z M0 74L-9 9L0 0Z M-74 0L-9 -9L0 0Z M74 0L9 9L0 0Z" fill="${st.ink}"/><path d="M0 -74L-9 -9L0 0Z M0 74L9 9L0 0Z M-74 0L-9 9L0 0Z M74 0L9 -9L0 0Z" fill="${st.ink}" opacity=".35"/>
        <path d="M0 -40L5 -5L0 0Z M40 0L5 5L0 0Z M0 40L-5 5L0 0Z M-40 0L-5 -5L0 0Z" fill="${st.ink}" opacity=".6" transform="rotate(45)"/>
        <text y="-82" text-anchor="middle" font-size="22" fill="${st.ink}" font-family="Georgia, serif">N</text></g>`;
    }

    const dash = { tracejado: "18 12", linha: "", pontilhado: "1 12", pegadas: "" }[o.rota];
    const cap = o.rota === "pontilhado" ? "round" : "butt";
    const routeVisible = o.rota === "pegadas" ? "" : `<path d="${routeD}" fill="none" stroke="${routeColor}" stroke-width="${o.rota === "pontilhado" ? 9 : 6}" stroke-linecap="${cap}" ${dash ? `stroke-dasharray="${dash}"` : ""} mask="url(#${id}m)"/>`;
    const city = ([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${st.land}" stroke="${st.ink}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="5" fill="${st.ink}"/>`;
    const svg = ctx.html(`<svg class="mp-svg" viewBox="0 0 1600 900" preserveAspectRatio="none">
      <defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900"><path class="mp-reveal" d="${routeD}" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round"/></mask></defs>
      ${land}${compass}
      <rect x="18" y="18" width="1564" height="864" fill="none" stroke="${st.ink}" stroke-width="3"/><rect x="30" y="30" width="1540" height="840" fill="none" stroke="${st.ink}" stroke-width="1.2"/>
      <path class="mp-guide" d="${routeD}" fill="none" stroke="none"/>
      ${routeVisible}<g class="mp-feet"></g>${city(A)}${city(B)}<g class="mp-marker"></g></svg>`, map);

    const label = (txt, [x, y], below) => {
      if ( !txt ) return;
      const el = ctx.text(`mp-label${below ? " is-below" : ""}`, txt, map);
      el.style.left = `${(x / 1600) * 100}%`;
      el.style.top = `${(y / 900) * 100}%`;
    };
    label(o.origem, A, A[1] < B[1] + 60);
    label(o.destino, B, !(A[1] < B[1] + 60));

    const guide = svg.querySelector(".mp-guide");
    const reveal = svg.querySelector(".mp-reveal");
    const L = guide.getTotalLength?.() || 1500;
    reveal.style.strokeDasharray = `${L} ${L}`;
    reveal.style.strokeDashoffset = String(L);
    const marker = svg.querySelector(".mp-marker");
    marker.innerHTML = {
      ponto: `<g class="mp-pin"><ellipse cx="0" cy="2" rx="9" ry="3.5" fill="#000" opacity=".3"/><path d="M0 0C-4 -10 -14 -18 -14 -30A14 14 0 1 1 14 -30C14 -18 4 -10 0 0Z" fill="${routeColor}" stroke="${st.ink}" stroke-width="2"/><circle cy="-30" r="5" fill="${st.land}"/></g>`,
      navio: `<g class="mp-ship"><path d="M-22 -6H22L14 6H-14Z" fill="${st.ink}"/><path d="M-2 -8V-40L18 -12Z" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/><path d="M-4 -10V-34L-18 -12Z" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/></g>`,
      carroca: `<g class="mp-cart"><path d="M-20 -22H16V-6H-20Z" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/><path d="M-22 -22Q-2 -40 18 -22" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/><circle cx="-12" cy="-4" r="6" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/><circle cx="8" cy="-4" r="6" fill="${st.land}" stroke="${st.ink}" stroke-width="2"/><path d="M16 -12H30" stroke="${st.ink}" stroke-width="2"/></g>`,
      nenhum: ""
    }[o.marcador] ?? "";

    /* pegadas: pares alternados ao longo do caminho */
    const feet = [];
    if ( o.rota === "pegadas" ) {
      const g = svg.querySelector(".mp-feet");
      const NS = "http://www.w3.org/2000/svg";
      for ( let s = 10, k = 0; s < L - 10; s += 26, k++ ) {
        const p = guide.getPointAtLength(s);
        const q = guide.getPointAtLength(Math.min(L, s + 2));
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        const side = k & 1 ? 1 : -1;
        const e = document.createElementNS(NS, "ellipse");
        e.setAttribute("cx", (p.x + Math.cos(ang + Math.PI / 2) * 6 * side).toFixed(1));
        e.setAttribute("cy", (p.y + Math.sin(ang + Math.PI / 2) * 6 * side).toFixed(1));
        e.setAttribute("rx", "6");
        e.setAttribute("ry", "3.4");
        e.setAttribute("transform", `rotate(${(ang * 180 / Math.PI).toFixed(1)} ${e.getAttribute("cx")} ${e.getAttribute("cy")})`);
        e.setAttribute("fill", routeColor);
        e.setAttribute("opacity", "0");
        g.append(e);
        feet.push({ e, at: s / L });
      }
    }

    const { enter, exit, hold, infinite } = ctx.timing;
    const drawMs = infinite || !Number.isFinite(hold) ? 9000 : Math.max(1200, hold * 0.88);
    let holdStart = null;
    let lastK = -1;
    ctx.onPhase(phase => {
      if ( phase === "hold" ) holdStart = performance.now();
    });
    ctx.frame(({ now }) => {
      const k = holdStart === null ? 0 : easeInOut(clamp((now - holdStart) / drawMs));
      if ( Math.abs(k - lastK) < 0.0005 ) return;
      lastK = k;
      reveal.style.strokeDashoffset = String(L * (1 - k));
      for ( const f of feet ) if ( f.at <= k ) f.e.setAttribute("opacity", "0.85");
      if ( marker.firstElementChild ) {
        const p = guide.getPointAtLength(L * k);
        const q = guide.getPointAtLength(Math.min(L, L * k + 4));
        const flip = q.x < p.x - 0.5 ? -1 : 1;
        const bob = o.marcador === "navio" ? Math.sin(now / 300) * 2 : 0;
        marker.setAttribute("transform", `translate(${p.x.toFixed(1)} ${(p.y + bob).toFixed(1)}) scale(${flip} 1)`);
      }
    });

    /* desenrolar: duas varas de madeira abrem o papel do centro para as bordas */
    const rollL = ctx.div("mp-roller mp-roller--l");
    const rollR = ctx.div("mp-roller mp-roller--r");
    const open = [{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0% 0 0%)" }];
    const ease = "cubic-bezier(.35,.05,.2,1)";
    ctx.tween(map, open, { duration: enter, easing: ease });
    ctx.tween(rollL, [{ left: "50%", opacity: 1 }, { left: "0%", opacity: 1, offset: 0.85 }, { left: "-3%", opacity: 0 }], { duration: enter, easing: ease });
    ctx.tween(rollR, [{ left: "50%", opacity: 1 }, { left: "100%", opacity: 1, offset: 0.85 }, { left: "103%", opacity: 0 }], { duration: enter, easing: ease });
    ctx.onPhase(phase => {
      if ( phase !== "out" ) return;
      ctx.tween(map, [null, { clipPath: "inset(0 50% 0 50%)" }], { duration: exit, easing: "cubic-bezier(.6,0,.6,1)" });
      ctx.tween(rollL, [{ left: "-3%", opacity: 0 }, { left: "0%", opacity: 1, offset: 0.12 }, { left: "50%", opacity: 1 }], { duration: exit, easing: "cubic-bezier(.6,0,.6,1)" });
      ctx.tween(rollR, [{ left: "103%", opacity: 0 }, { left: "100%", opacity: 1, offset: 0.12 }, { left: "50%", opacity: 1 }], { duration: exit, easing: "cubic-bezier(.6,0,.6,1)" });
    });
  }
};
