/**
 * Motor das telas: monta o efeito, conduz as fases e limpa tudo no fim.
 *
 * Toda tela tem três fases, marcadas em data-phase no elemento raiz:
 *   in    entrada (o efeito cobre a tela)
 *   hold  espera  (o efeito fica em loop; dura o que sobrar da duração, ou até o mestre encerrar)
 *   out   saída   (o efeito some)
 * O CSS dos efeitos usa --tyt-in, --tyt-hold e --tyt-out (em ms) para acompanhar a duração escolhida.
 *
 * Sem dependências do Foundry: main.mjs injeta som, permissões e o botão de encerrar via configure().
 */
import { getEffect } from "./effects/index.mjs";
import { normalize, timingOf } from "./fields.mjs";
import { clamp, makeRng } from "./art.mjs";
import { env } from "./env.mjs";

export { configure } from "./env.mjs";

/** Uma tela "até encerrar" some sozinha depois disso, para ninguém ficar preso se o mestre cair. */
const SAFETY_MS = 30 * 60 * 1000;
const PRELOAD_MS = 900;
/** O máximo que a saída espera pelo exitGate (ex.: a cena nova carregar) antes de sair assim mesmo. */
export const GATE_MAX_MS = 20000;

let fullscreen = null;

export function currentScreen() {
  return fullscreen;
}

/** Encerra a tela cheia deste cliente (com a animação de saída, ou na hora). */
export function stopLocal({ immediate = false } = {}) {
  if ( !fullscreen ) return false;
  if ( immediate ) fullscreen.destroy();
  else fullscreen.finish();
  return true;
}

function preload(src) {
  if ( !src ) return Promise.resolve();
  return new Promise(resolve => {
    const img = new Image();
    const timer = setTimeout(resolve, PRELOAD_MS);
    img.onload = img.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    img.src = env.resolvePath(src);
  });
}

/**
 * Mostra uma tela.
 * @param {string} effectId
 * @param {object} raw            valores dos campos (o que faltar usa o padrão do efeito)
 * @param {object} [options]
 * @param {HTMLElement} [options.container]  onde montar (padrão: tela cheia no body)
 * @param {boolean} [options.preview]        prévia do painel: sem som, espera encurtada
 * @param {number} [options.seed]            semente do cenário (a mesma para todos os jogadores)
 * @param {Function} [options.exitGate]      () => Promise; a saída espera por ela (no máximo GATE_MAX_MS)
 * @returns {Promise<Run>}
 */
export async function play(effectId, raw = {}, { container = null, preview = false, seed = null, exitGate = null } = {}) {
  const fx = getEffect(effectId);
  if ( !fx ) throw new Error(`Take Your Time: efeito desconhecido "${effectId}"`);
  const o = normalize(fx, raw);
  const images = (fx.fields ?? []).filter(f => f.type === "image").map(f => o[f.key]).filter(Boolean);
  await Promise.all(images.map(preload));
  const run = new Run(fx, o, {
    container,
    preview,
    seed: Number.isFinite(seed) ? seed : Math.floor(Math.random() * 2 ** 31),
    exitGate: !preview && typeof exitGate === "function" ? exitGate : null
  });
  if ( !preview ) {
    if ( fullscreen && fullscreen !== run ) fullscreen.destroy();
    fullscreen = run;
    run.done.then(() => {
      if ( fullscreen === run ) fullscreen = null;
    });
  }
  return run;
}

export class Run {
  constructor(fx, o, { container, preview, seed, exitGate = null }) {
    this.fx = fx;
    this.o = o;
    this.preview = !!preview;
    this.seed = seed;
    this.exitGate = exitGate;
    this.gating = false;
    this.t = timingOf(fx, o, { preview });
    this.rng = makeRng(seed);
    this.frames = new Set();
    this.phaseFns = [];
    this.cleanups = [];
    this.timers = new Set();
    this.sounds = [];
    this.phase = "in";
    this.ended = false;
    this.t0 = performance.now();
    this.phaseT0 = this.t0;
    this.done = new Promise(resolve => (this._resolve = resolve));

    const root = this.root = document.createElement("div");
    root.className = `tyt-overlay tyt-fx--${fx.id}`;
    root.classList.toggle("is-preview", this.preview);
    root.setAttribute("aria-hidden", "true");
    root.dataset.phase = "in";
    if ( this.t.infinite ) root.dataset.infinite = "";
    const holdMs = Number.isFinite(this.t.hold) ? this.t.hold : 0;
    root.style.setProperty("--tyt-in", `${this.t.enter}ms`);
    root.style.setProperty("--tyt-hold", `${holdMs}ms`);
    root.style.setProperty("--tyt-out", `${this.t.exit}ms`);
    root.style.setProperty("--tyt-total", `${this.t.enter + holdMs + this.t.exit}ms`);
    if ( o.fonte ) root.style.fontFamily = o.fonte;
    if ( o.corTexto ) root.style.setProperty("--tyt-text", o.corTexto);
    (container ?? document.body).append(root);

    this.ctx = makeContext(this);
    try {
      this.api = fx.build(this.ctx, o) ?? {};
      if ( fx.caption !== false && o.posicao !== "oculto" ) buildCaption(this.ctx, o, fx.caption ?? "cinema");
      if ( o.barra && !this.t.infinite ) this.ctx.div("tyt-progress");
    } catch ( err ) {
      this.destroy();
      throw err;
    }

    if ( !this.preview ) {
      if ( o.som ) this.sound(o.som, o.volume, !!o.somRepetir);
      /* só o mestre controla a tela; Esc esconde só para ele (para arrumar a cena enquanto os jogadores esperam) */
      if ( env.isGM() ) {
        this.addGMButtons();
        const onKey = ev => {
          if ( ev.key === "Escape" ) this.finish({ force: true });
        };
        window.addEventListener("keydown", onKey, true);
        this.cleanups.push(() => window.removeEventListener("keydown", onKey, true));
      }
    }

    this.after(this.t.enter, () => this.setPhase("hold"));
    const holdFor = this.t.infinite ? SAFETY_MS : this.t.hold;
    this.after(this.t.enter + holdFor, () => this.finish());
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  addGMButtons() {
    const bar = document.createElement("div");
    bar.className = "tyt-gm";
    const make = (icon, label, fn) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tyt-stop";
      btn.innerHTML = `<i class="fa-solid ${icon}"></i><span>${label}</span>`;
      btn.addEventListener("click", ev => {
        ev.preventDefault();
        fn();
      });
      bar.append(btn);
    };
    make("fa-eye-slash", "Esconder só para mim (Esc)", () => this.finish({ force: true }));
    make("fa-stop", "Encerrar para todos", () => (env.onGMStop ? env.onGMStop() : this.finish()));
    this.root.append(bar);
  }

  after(ms, fn) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if ( !this.ended ) fn();
    }, Math.max(0, ms));
    this.timers.add(id);
    return id;
  }

  setPhase(phase) {
    if ( this.ended || this.phase === phase ) return;
    this.phase = phase;
    this.phaseT0 = performance.now();
    this.root.dataset.phase = phase;
    for ( const fn of this.phaseFns ) {
      try {
        fn(phase);
      } catch ( err ) {
        console.error("Take Your Time |", err);
      }
    }
  }

  /**
   * Vai para a saída (ou ignora se já está saindo). Com exitGate, a saída espera a promessa
   * terminar (no máximo GATE_MAX_MS) e o efeito segue na espera até lá; force sai na hora.
   */
  finish({ force = false } = {}) {
    if ( this.ended || this.phase === "out" ) return;
    if ( !force && this.exitGate ) {
      if ( this.gating ) return;
      this.gating = true;
      const gate = this.exitGate;
      const cap = new Promise(resolve => setTimeout(resolve, GATE_MAX_MS));
      const wait = Promise.resolve().then(gate).catch(err => console.warn("Take Your Time | saída", err));
      Promise.race([wait, cap]).then(() => this.finish({ force: true }));
      return;
    }
    for ( const id of this.timers ) clearTimeout(id);
    this.timers.clear();
    this.setPhase("out");
    for ( const s of this.sounds ) if ( s.loop ) s.p.then(snd => snd?.stop?.(Math.min(1500, this.t.exit)));
    this.after(this.t.exit, () => this.destroy());
  }

  destroy() {
    if ( this.ended ) return;
    this.ended = true;
    cancelAnimationFrame(this.raf);
    for ( const id of this.timers ) clearTimeout(id);
    this.timers.clear();
    for ( const s of this.sounds ) if ( s.loop ) s.p.then(snd => snd?.stop?.(400));
    for ( const fn of this.cleanups.splice(0) ) {
      try {
        fn();
      } catch ( err ) {
        console.error("Take Your Time |", err);
      }
    }
    try {
      this.api?.destroy?.();
    } catch ( err ) {
      console.error("Take Your Time |", err);
    }
    for ( const a of this.root.getAnimations?.({ subtree: true }) ?? [] ) a.cancel();
    this.root.remove();
    this._resolve();
  }

  sound(src, volume, loop = false) {
    if ( this.preview || !src || !env.playSound ) return null;
    const p = Promise.resolve(env.playSound(env.resolvePath(src), volume, loop)).catch(err => {
      console.warn("Take Your Time | som", err);
      return null;
    });
    this.sounds.push({ p, loop });
    return p;
  }

  /** Progresso dentro da fase atual (0 a 1). Na espera sem fim, conta em ciclos de `loopMs`. */
  progress(now = performance.now(), loopMs = 10000) {
    const dt = now - this.phaseT0;
    if ( this.phase === "in" ) return clamp(dt / (this.t.enter || 1));
    if ( this.phase === "out" ) return clamp(dt / (this.t.exit || 1));
    if ( !Number.isFinite(this.t.hold) || this.t.infinite ) return (dt % loopMs) / loopMs;
    return clamp(dt / (this.t.hold || 1));
  }

  /** Quanto o efeito "está na tela": sobe na entrada, fica em 1, desce na saída. */
  level(now = performance.now()) {
    if ( this.phase === "in" ) return this.progress(now);
    if ( this.phase === "out" ) return 1 - this.progress(now);
    return 1;
  }

  tick(now) {
    if ( this.ended ) return;
    const last = this.lastFrame ?? now;
    this.lastFrame = now;
    if ( this.frames.size ) {
      const info = {
        now,
        t: now - this.t0,
        dt: Math.min(80, now - last),
        phase: this.phase,
        p: this.progress(now),
        level: this.level(now)
      };
      for ( const fn of this.frames ) {
        try {
          fn(info);
        } catch ( err ) {
          console.error("Take Your Time |", err);
          this.frames.delete(fn);
        }
      }
    }
    this.raf = requestAnimationFrame(this.tick);
  }
}

/** O que cada efeito recebe em build(ctx, o). */
function makeContext(run) {
  const root = run.root;
  const ctx = {
    root,
    o: run.o,
    rng: run.rng,
    seed: run.seed,
    preview: run.preview,
    timing: run.t,
    env,

    el(tag, cls, parent = root) {
      const n = document.createElement(tag);
      if ( cls ) n.className = cls;
      if ( parent ) parent.append(n);
      return n;
    },
    div(cls, parent = root) {
      return ctx.el("div", cls, parent);
    },
    /** Texto do usuário: sempre via textContent. */
    text(cls, str, parent = root, tag = "div") {
      const n = ctx.el(tag, cls, parent);
      n.textContent = str;
      return n;
    },
    /** Markup do próprio módulo (nunca texto do usuário). */
    html(markup, parent = root) {
      const tpl = document.createElement("template");
      tpl.innerHTML = markup.trim();
      const node = tpl.content.firstElementChild;
      if ( parent && node ) parent.append(node);
      return node;
    },
    img(src, cls, parent = root) {
      const im = ctx.el("img", cls, parent);
      im.alt = "";
      im.decoding = "async";
      im.draggable = false;
      im.addEventListener("error", () => im.remove(), { once: true });
      im.src = env.resolvePath(src);
      return im;
    },
    vars(obj, el = root) {
      for ( const [k, v] of Object.entries(obj) ) el.style.setProperty(k, String(v));
    },
    /** Canvas que acompanha o tamanho do elemento; desenhe em px de CSS. */
    canvas(cls = "", parent = root, { res = 1, maxDpr = 1.5 } = {}) {
      const el = ctx.el("canvas", `tyt-canvas ${cls}`.trim(), parent);
      const g = el.getContext("2d");
      const c = { el, g, w: 1, h: 1, scale: 1, onResize: null };
      const fit = () => {
        /* tamanho de layout, sem as escalas das animações de entrada (getBoundingClientRect as inclui) */
        const dpr = Math.min(maxDpr, window.devicePixelRatio || 1) * res;
        const w = Math.max(1, el.clientWidth);
        const h = Math.max(1, el.clientHeight);
        if ( Math.abs(w - c.w) < 0.5 && Math.abs(h - c.h) < 0.5 && dpr === c.scale ) return;
        c.w = w;
        c.h = h;
        c.scale = dpr;
        el.width = Math.max(1, Math.round(w * dpr));
        el.height = Math.max(1, Math.round(h * dpr));
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.onResize?.(c);
      };
      fit();
      if ( globalThis.ResizeObserver ) {
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        run.cleanups.push(() => ro.disconnect());
      }
      return c;
    },
    frame(fn) {
      run.frames.add(fn);
      return () => run.frames.delete(fn);
    },
    onPhase(fn) {
      run.phaseFns.push(fn);
    },
    after(ms, fn) {
      return run.after(ms, fn);
    },
    cleanup(fn) {
      run.cleanups.push(fn);
    },
    sound(src, volume = run.o.volume) {
      return run.sound(src, volume);
    },
    phase: () => run.phase,
    now: () => performance.now() - run.t0,
    progress: loopMs => run.progress(performance.now(), loopMs),
    level: () => run.level(),
    /**
     * Web Animations com preenchimento. Se o primeiro quadro for null, começa do estado atual
     * (útil quando o mestre encerra no meio de uma animação).
     */
    tween(el, frames, opts = {}) {
      const list = [...frames];
      if ( list[0] === null ) {
        const cs = getComputedStyle(el);
        const props = Object.keys(list[1] ?? {}).filter(k => k !== "offset" && k !== "easing");
        list[0] = Object.fromEntries(props.map(p => [p, cs[p]]));
        for ( const a of el.getAnimations() ) a.cancel();
      }
      const anim = el.animate(list, { fill: "forwards", ...opts });
      return anim;
    }
  };
  return ctx;
}

/** Título e subtítulo no estilo pedido pelo efeito (cinema, hud, pergaminho, terminal, pincel). */
function buildCaption(ctx, o, style) {
  if ( !o.titulo && !o.subtitulo ) return null;
  const cap = ctx.div(`tyt-caption tyt-caption--${style} tyt-pos--${o.posicao}`);
  if ( o.titulo ) ctx.text("tyt-caption-title", o.titulo, cap);
  if ( o.subtitulo ) {
    const sub = ctx.text("tyt-caption-sub", o.subtitulo, cap);
    if ( o.pontinhos ) {
      const dots = ctx.el("span", "tyt-ellipsis", sub);
      for ( let i = 0; i < 3; i++ ) {
        const d = ctx.text("tyt-ellipsis-dot", ".", dots, "span");
        d.style.setProperty("--d", String(i));
      }
    }
  }
  return cap;
}
