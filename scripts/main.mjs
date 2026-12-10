/**
 * Take Your Time: telas de transição em tela cheia para todos os jogadores.
 * O mestre escolhe, edita e dispara pelo painel (botão nos controles de token, menu de
 * configurações ou atalho). Também há uma API para macros: game.modules.get("take-your-time").api
 */
import { configure } from "./core.mjs";
import { EFFECTS, getEffect } from "./effects/index.mjs";
import {
  MODULE_ID, MODULE_TITLE, isGM, previewForMe, registerQueries, registerSettings, showForAll, stopForAll
} from "./net.mjs";
import { PanelLauncher, TakeYourTimePanel } from "./panel.mjs";

/* ---------- som ---------- */

function wrapSound(sound) {
  if ( !sound ) return null;
  return {
    stop(fadeMs = 0) {
      try {
        if ( fadeMs > 0 && typeof sound.fade === "function" ) {
          sound.fade(0, { duration: fadeMs });
          setTimeout(() => sound.stop?.(), fadeMs + 60);
        }
        else sound.stop?.();
      } catch ( err ) {
        console.warn(`${MODULE_ID} | som`, err);
      }
    }
  };
}

async function playSound(src, volume = 0.6, loop = false) {
  const AH = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  if ( !AH || !src ) return null;
  const sound = await AH.play({ src, volume, autoplay: true, loop, channel: "interface" }, false);
  return wrapSound(sound);
}

/* sons de porta do próprio Foundry (CONFIG.Wall.doorSounds), escolhidos por tipo de porta */
const DOOR_AUTO = {
  madeira: ["woodCreaky", "woodBasic"],
  dupla: ["woodHeavy", "woodBasic"],
  masmorra: ["woodHeavy", "stoneBasic", "woodBasic"],
  grade: ["industrialCreaky", "industrial", "jail", "metal"],
  cela: ["jail", "metal", "industrial"],
  scifi: ["futuristicFast", "futuristicHydraulic", "slidingMetal"],
  escotilha: ["futuristicHydraulic", "futuristicFast", "slidingMetal"],
  pedra: ["stoneRocky", "stoneBasic", "slidingMarble"]
};

function doorOpenSound(key) {
  const s = CONFIG.Wall?.doorSounds?.[key]?.open;
  if ( !s ) return null;
  return Array.isArray(s) ? s[Math.floor(Math.random() * s.length)] ?? null : s;
}

function doorSound(key, variant) {
  if ( !key || key === "nenhum" ) return null;
  if ( key !== "auto" ) return doorOpenSound(key);
  for ( const k of DOOR_AUTO[variant] ?? ["woodBasic"] ) {
    const p = doorOpenSound(k);
    if ( p ) return p;
  }
  return null;
}

function doorSoundChoices() {
  const out = {};
  for ( const [k, v] of Object.entries(CONFIG.Wall?.doorSounds ?? {}) ) {
    if ( !v?.open ) continue;
    out[k] = `Foundry: ${game.i18n?.localize(v.label ?? k) ?? k}`;
  }
  return out;
}

/* ---------- cenas ---------- */

/** Cenas do mundo em ordem alfabética, para o campo "Levar todos para a cena". */
function sceneChoices() {
  const scenes = [...(game.scenes?.contents ?? [])];
  scenes.sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), "pt-BR"));
  const out = {};
  for ( const s of scenes ) {
    const name = s.name || s.id;
    out[s.id] = s.active ? `${name} (ativa agora)` : name;
  }
  return out;
}

/** Aceita id, nome ou o próprio documento da cena. */
function sceneIdFrom(x) {
  if ( !x ) return "";
  if ( typeof x === "object" ) return game.scenes.get(x.id)?.id ?? "";
  const s = String(x);
  return game.scenes.get(s)?.id ?? game.scenes.getName(s)?.id ?? "";
}

/* ---------- API para macros ---------- */

/** Converte as opções da macro antiga (v1) para o efeito clássico. */
function legacyOptions(op = {}) {
  const o = { ...op };
  const out = {};
  if ( "texto" in o ) out.titulo = o.texto;
  for ( const k of ["subtitulo", "imagem", "imagemSilhueta", "espelharImagem", "tamanhoImagem", "imagemGiro", "giroSilhueta", "fundo", "opacidadeFundo", "som", "volume", "fonte"] ) {
    if ( k in o ) out[k] = o[k];
  }
  if ( Number.isFinite(o.duracao) ) out.duracao = o.duracao > 300 ? o.duracao / 1000 : o.duracao;
  if ( o.cores && typeof o.cores === "object" ) {
    if ( o.cores.principal ) out.corPrincipal = o.cores.principal;
    if ( o.cores.escuro ) out.corEscura = o.cores.escuro;
    if ( o.cores.claro ) out.corClara = o.cores.claro;
  }
  return out;
}

function usersFrom(para) {
  if ( !para ) return null;
  const list = Array.isArray(para) ? para : [para];
  return list.map(x => (typeof x === "string" ? game.users.get(x) ?? game.users.getName(x) : x)).filter(Boolean);
}

const api = {
  /** Lista dos efeitos: [{ id, label, group }] */
  get effects() {
    return EFFECTS.map(fx => ({ id: fx.id, label: fx.label, group: fx.group }));
  },
  /**
   * Mostra uma tela para todos (só o mestre).
   * @param {string} efeito    id do efeito (veja api.effects)
   * @param {object} opcoes    campos do efeito; o que faltar usa o que está salvo no painel, depois o padrão.
   *                           cena: nome, id ou Scene para levar todos até ela; cenaQuando: "coberta" | "depois"
   * @param {object} [extra]   { para: ["Nome" | id | User], mestre: true }
   */
  async play(efeito = "take-your-time", opcoes = {}, { para = null, mestre = true } = {}) {
    const fx = getEffect(efeito);
    if ( !fx ) throw new Error(`${MODULE_TITLE}: efeito desconhecido "${efeito}". Veja api.effects.`);
    const saved = game.settings.get(MODULE_ID, "configs")?.[efeito] ?? {};
    const values = { ...saved, ...opcoes };
    if ( opcoes?.cena ) {
      values.cena = sceneIdFrom(opcoes.cena);
      if ( !values.cena ) throw new Error(`${MODULE_TITLE}: cena "${opcoes.cena?.name ?? opcoes.cena}" não encontrada.`);
    }
    return showForAll(efeito, values, { users: usersFrom(para), includeSelf: mestre });
  },
  /** Mostra só para quem chamou (prévia em tela cheia). */
  preview(efeito = "take-your-time", opcoes = {}) {
    const saved = game.settings.get(MODULE_ID, "configs")?.[efeito] ?? {};
    return previewForMe(efeito, { ...saved, ...opcoes });
  },
  /** Encerra a tela de todos. */
  stop: () => stopForAll(),
  /** Abre o painel do mestre. */
  open: efeito => TakeYourTimePanel.open(efeito ?? null),
  /** Compatível com a macro da versão 1: api.broadcast({ texto, subtitulo, duracao (ms), cores, ... }). */
  broadcast(opcoes = {}) {
    return api.play("take-your-time", legacyOptions(opcoes));
  }
};

/* ---------- registro ---------- */

Hooks.once("init", () => {
  registerSettings();
  registerQueries();
  configure({
    playSound,
    doorSound,
    doorSoundChoices,
    sceneChoices,
    isGM,
    onGMStop: () => stopForAll(),
    resolvePath: p => p
  });

  game.settings.registerMenu(MODULE_ID, "painel", {
    name: "Painel de telas de transição",
    label: "Abrir o painel",
    hint: "Escolha a tela, edite textos, cores, tempos e sons, veja a prévia e mostre para todos.",
    icon: "fa-solid fa-hourglass-half",
    type: PanelLauncher,
    restricted: true
  });

  game.keybindings.register(MODULE_ID, "painel", {
    name: "Abrir o painel do Take Your Time",
    editable: [],
    restricted: true,
    onDown: () => {
      if ( !isGM() ) return false;
      TakeYourTimePanel.open();
      return true;
    }
  });

  game.keybindings.register(MODULE_ID, "encerrar", {
    name: "Encerrar a tela de transição para todos",
    editable: [],
    restricted: true,
    onDown: () => {
      if ( !isGM() ) return false;
      stopForAll();
      return true;
    }
  });

  game.modules.get(MODULE_ID).api = api;
});

Hooks.on("getSceneControlButtons", controls => {
  if ( !isGM() ) return;
  const tokens = controls?.tokens;
  if ( !tokens?.tools ) return;
  tokens.tools.takeYourTime = {
    name: "takeYourTime",
    title: "Telas de transição (Take Your Time)",
    icon: "fa-solid fa-hourglass-half",
    order: Object.keys(tokens.tools).length,
    button: true,
    visible: true,
    onChange: () => TakeYourTimePanel.open()
  };
});
