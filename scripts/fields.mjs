/**
 * Campos editáveis das telas e normalização dos valores.
 * Nada aqui depende do Foundry, para poder ser testado num navegador comum.
 *
 * Tipos de campo: text, textarea, number, boolean, color, select, image, audio, font.
 * Cada efeito declara os próprios campos (seção "efeito") e herda COMMON_FIELDS,
 * podendo esconder alguns (fx.omit) e trocar os padrões (fx.defaults).
 */
import { env } from "./env.mjs";

export const SECTIONS = Object.freeze({
  efeito: "Efeito",
  texto: "Texto",
  tempo: "Tempo",
  som: "Som",
  cena: "Cena"
});

/** Quando a troca de cena acontece. */
export const SCENE_WHEN = Object.freeze({
  coberta: "Por trás da tela",
  depois: "Depois que a tela sumir"
});

export const POSITIONS = Object.freeze({
  baixo: "Embaixo, no centro",
  centro: "No meio da tela",
  topo: "Em cima",
  canto: "Canto de baixo, à direita",
  oculto: "Sem texto"
});

/** Pilhas de fonte prontas (as do Foundry vêm primeiro, porque todo jogador as tem). */
export const FONT_STACKS = Object.freeze({
  cinema: "\"Modesto Condensed\", \"Amiri\", Georgia, serif",
  serifa: "\"Amiri\", \"Palatino Linotype\", Georgia, serif",
  hud: "\"Bruno Ace\", \"Signika\", \"Segoe UI\", sans-serif",
  mono: "\"Courier New\", Courier, monospace",
  impacto: "Impact, \"Anton\", \"Arial Black\", sans-serif",
  limpa: "\"Signika\", \"Segoe UI\", sans-serif"
});

export const COMMON_FIELDS = Object.freeze([
  { key: "titulo", type: "text", label: "Título", max: 90, section: "texto", default: "" },
  { key: "subtitulo", type: "text", label: "Subtítulo", max: 140, section: "texto", default: "" },
  { key: "posicao", type: "select", label: "Onde fica o texto", choices: POSITIONS, section: "texto", default: "baixo" },
  { key: "pontinhos", type: "boolean", label: "Reticências animadas no fim do subtítulo", section: "texto", default: false },
  { key: "fonte", type: "font", label: "Fonte", max: 200, section: "texto", default: FONT_STACKS.cinema },
  { key: "corTexto", type: "color", label: "Cor do texto", section: "texto", default: "#f3ead6" },
  {
    key: "duracao", type: "number", label: "Duração total", min: 1.5, max: 180, step: 0.5, unit: "s",
    section: "tempo", default: 6,
    hint: "Da primeira imagem até a tela sumir, contando a entrada e a saída."
  },
  {
    key: "ateEncerrar", type: "boolean", label: "Fica na tela até eu encerrar", section: "tempo", default: false,
    hint: "A duração passa a valer só para a prévia. Encerre pelo painel, pelo botão discreto no canto da tela ou pelo atalho."
  },
  {
    key: "transicao", type: "number", label: "Ritmo da entrada e da saída", min: 0.4, max: 2.5, step: 0.1, unit: "×",
    section: "tempo", default: 1,
    hint: "1 = como o efeito foi feito. Acima de 1, a entrada e a saída ficam mais lentas; abaixo, mais rápidas."
  },
  { key: "barra", type: "boolean", label: "Barra de progresso no rodapé", section: "tempo", default: false },
  { key: "som", type: "audio", label: "Som (arquivo ou URL)", max: 2048, section: "som", default: "" },
  { key: "somRepetir", type: "boolean", label: "Repetir o som até a tela sumir", section: "som", default: false },
  { key: "volume", type: "number", label: "Volume", min: 0, max: 1, step: 0.05, section: "som", default: 0.6 },
  {
    key: "cena", type: "select", label: "Levar todos para a cena", section: "cena", default: "",
    choices: () => ({ "": "Não trocar de cena", ...env.sceneChoices() }),
    hint: "A cena é ativada como no menu de cenas: todos os conectados vão para ela, até quem não vê a tela. A escolha vale até você fechar o painel; os favoritos guardam a cena."
  },
  {
    key: "cenaQuando", type: "select", label: "Quando trocar", choices: SCENE_WHEN, section: "cena", default: "coberta",
    hint: "Por trás da tela: a troca acontece com a tela cobrindo tudo, e a saída espera a cena nova carregar em cada computador. Quando a tela some, todos já estão nela."
  }
]);

const fieldCache = new WeakMap();

/** Todos os campos de um efeito, na ordem do formulário, com os padrões do efeito aplicados. */
export function fieldsOf(fx) {
  if ( fieldCache.has(fx) ) return fieldCache.get(fx);
  const omit = new Set(fx.omit ?? []);
  const own = (fx.fields ?? []).map(f => ({ section: "efeito", ...f }));
  const common = COMMON_FIELDS.filter(f => !omit.has(f.key)).map(f => {
    const d = fx.defaults && Object.hasOwn(fx.defaults, f.key) ? fx.defaults[f.key] : f.default;
    return { ...f, default: d };
  });
  const list = Object.freeze([...own, ...common]);
  fieldCache.set(fx, list);
  return list;
}

export function defaultsOf(fx) {
  return Object.fromEntries(fieldsOf(fx).map(f => [f.key, f.default]));
}

export function choicesOf(field) {
  const c = typeof field.choices === "function" ? field.choices() : field.choices;
  return c && typeof c === "object" ? c : {};
}

function isColor(v) {
  if ( typeof v !== "string" || v.length > 40 ) return false;
  if ( globalThis.CSS?.supports ) return CSS.supports("color", v);
  return /^#[0-9a-f]{3,8}$/i.test(v);
}

/** <input type=color> só aceita #rrggbb. */
export function toHex6(v, fallback = "#000000") {
  if ( typeof v !== "string" ) return fallback;
  const s = v.trim();
  if ( /^#[0-9a-f]{6}$/i.test(s) ) return s.toLowerCase();
  if ( /^#[0-9a-f]{3}$/i.test(s) ) return `#${[...s.slice(1)].map(c => c + c).join("")}`.toLowerCase();
  if ( /^#[0-9a-f]{8}$/i.test(s) ) return s.slice(0, 7).toLowerCase();
  return fallback;
}

function coerce(field, value) {
  const d = field.default;
  switch ( field.type ) {
    case "number": {
      if ( value === null || value === undefined || typeof value === "boolean" ) return d;
      if ( typeof value === "string" && value.trim() === "" ) return d;
      const n = Number(value);
      if ( !Number.isFinite(n) ) return d;
      let x = Math.min(field.max ?? Infinity, Math.max(field.min ?? -Infinity, n));
      if ( field.step ) x = Math.round(x / field.step) * field.step;
      return Number(x.toFixed(4));
    }
    case "boolean":
      return typeof value === "boolean" ? value : d;
    case "color":
      if ( field.optional && value === "" ) return "";
      return isColor(value) ? value : d;
    case "select": {
      const choices = choicesOf(field);
      return typeof value === "string" && Object.hasOwn(choices, value) ? value : d;
    }
    default:
      return typeof value === "string" ? value.slice(0, field.max ?? 2048) : d;
  }
}

/**
 * Valores completos e seguros para um efeito. Os dados podem ter vindo pela rede,
 * então nada é usado sem checar tipo e limite.
 */
export function normalize(fx, raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for ( const f of fieldsOf(fx) ) out[f.key] = coerce(f, src[f.key]);
  return out;
}

export const PREVIEW_HOLD_MAX = 6000;
export const PREVIEW_HOLD_INFINITE = 4500;

/**
 * Tempos de cada fase em ms: entrada (enter), espera (hold) e saída (exit).
 * Se a duração for menor que entrada + saída, as duas encolhem na mesma proporção.
 * Na prévia do painel a espera é encurtada.
 */
export function timingOf(fx, o, { preview = false } = {}) {
  const base = typeof fx.timing === "function" ? fx.timing(o) : (fx.timing ?? { enter: 1000, exit: 1000 });
  let enter = base.enter * o.transicao;
  let exit = base.exit * o.transicao;
  const total = o.duracao * 1000;
  const infinite = !!o.ateEncerrar;
  if ( !infinite && enter + exit > total ) {
    const k = total / (enter + exit);
    enter *= k;
    exit *= k;
  }
  let hold = infinite ? Infinity : Math.max(0, total - enter - exit);
  if ( preview ) hold = infinite ? PREVIEW_HOLD_INFINITE : Math.min(hold, PREVIEW_HOLD_MAX);
  enter = Math.round(enter);
  exit = Math.round(exit);
  const finiteHold = Number.isFinite(hold) ? Math.round(hold) : Infinity;
  return {
    enter,
    hold: finiteHold,
    exit,
    infinite: infinite && !preview,
    shortened: preview && (infinite || finiteHold < total - enter - exit - 1),
    total: Number.isFinite(finiteHold) ? enter + finiteHold + exit : Infinity
  };
}
