/**
 * Ponte com o Foundry: mandar a tela para os jogadores, encerrar, e guardar as configurações
 * do mestre (últimos valores de cada efeito e favoritos).
 */
import { play, stopLocal } from "./core.mjs";
import { getEffect } from "./effects/index.mjs";
import { normalize } from "./fields.mjs";

export const MODULE_ID = "take-your-time";
export const MODULE_TITLE = "Take Your Time";
export const QUERY_PLAY = `${MODULE_ID}.play`;
export const QUERY_STOP = `${MODULE_ID}.stop`;
const QUERY_TIMEOUT = 15000;

export function isGM() {
  return !!game.user?.isGM;
}

/** Jogadores conectados, sem contar quem está usando este cliente. */
export function otherActiveUsers() {
  return game.users.filter(u => u.active && !u.isSelf);
}

function newSeed() {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * Mostra uma tela para os jogadores escolhidos (padrão: todos os conectados) e, se pedido, para o mestre.
 * Todos recebem a mesma semente, então o cenário sorteado é igual em todas as telas.
 * @returns {Promise<{sent: number, failed: string[]}>}
 */
export async function showForAll(effectId, values = {}, { users = null, includeSelf = true, seed = null } = {}) {
  if ( !isGM() ) throw new Error(`${MODULE_TITLE}: só o mestre pode mostrar telas para os jogadores.`);
  const fx = getEffect(effectId);
  if ( !fx ) throw new Error(`${MODULE_TITLE}: efeito desconhecido "${effectId}".`);
  const o = normalize(fx, values);
  const data = { from: game.user.id, fx: effectId, o, seed: Number.isFinite(seed) ? seed : newSeed() };
  const targets = (users ?? otherActiveUsers()).filter(u => u?.active && !u.isSelf);
  /* User#query existe desde a v13 (User.queryMany só na v14), então uma consulta por jogador */
  const pending = Promise.allSettled(targets.map(u => u.query(QUERY_PLAY, data, { timeout: QUERY_TIMEOUT })));
  if ( includeSelf ) {
    play(effectId, o, { seed: data.seed }).catch(err => console.error(`${MODULE_ID} |`, err));
  }
  const settled = await pending;
  const failed = targets.filter((u, i) => settled[i].status === "rejected" || settled[i].value === false).map(u => u.name);
  if ( failed.length ) {
    ui.notifications.warn(`${MODULE_TITLE}: a tela não chegou para ${failed.join(", ")}.`);
    console.warn(`${MODULE_ID} | não chegou para`, failed, settled);
  }
  return { sent: targets.length - failed.length, failed };
}

/** Encerra a tela de todo mundo (com a animação de saída). */
export async function stopForAll() {
  if ( !isGM() ) return;
  stopLocal();
  const data = { from: game.user.id };
  await Promise.allSettled(otherActiveUsers().map(u => u.query(QUERY_STOP, data, { timeout: QUERY_TIMEOUT })));
}

/** Só o mestre mostra só para si (tela cheia, com som, sem mandar para ninguém). */
export function previewForMe(effectId, values = {}, seed = null) {
  return play(effectId, values, { seed: Number.isFinite(seed) ? seed : newSeed() });
}

export function registerQueries() {
  const fromGM = data => !!game.users.get(data?.from)?.isGM;
  CONFIG.queries[QUERY_PLAY] = async data => {
    if ( !fromGM(data) || typeof data.fx !== "string" || !getEffect(data.fx) ) return false;
    await play(data.fx, data.o, { seed: Number(data.seed) });
    return true;
  };
  CONFIG.queries[QUERY_STOP] = async data => {
    if ( !fromGM(data) ) return false;
    stopLocal();
    return true;
  };
}

/* ---------- configurações guardadas ---------- */

export function registerSettings() {
  game.settings.register(MODULE_ID, "configs", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MODULE_ID, "presets", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MODULE_ID, "lastEffect", { scope: "client", config: false, type: String, default: "take-your-time" });
  game.settings.register(MODULE_ID, "gmSees", { scope: "client", config: false, type: Boolean, default: true });
}

export function getSetting(key) {
  try {
    return game.settings.get(MODULE_ID, key);
  } catch ( err ) {
    return null;
  }
}

export function setSetting(key, value) {
  return game.settings.set(MODULE_ID, key, value);
}

export function savedConfig(effectId) {
  const all = getSetting("configs");
  const v = all && typeof all === "object" ? all[effectId] : null;
  return v && typeof v === "object" ? foundry.utils.deepClone(v) : null;
}

const pendingConfigs = {};
let configTimer = null;

/** Guarda os valores de um efeito (agrupa várias mudanças seguidas numa gravação só). */
export function rememberConfig(effectId, values) {
  if ( !isGM() ) return;
  pendingConfigs[effectId] = foundry.utils.deepClone(values);
  clearTimeout(configTimer);
  configTimer = setTimeout(flushConfigs, 700);
}

export async function flushConfigs() {
  clearTimeout(configTimer);
  configTimer = null;
  const keys = Object.keys(pendingConfigs);
  if ( !keys.length || !isGM() ) return;
  const all = foundry.utils.deepClone(getSetting("configs") ?? {});
  for ( const k of keys ) {
    all[k] = pendingConfigs[k];
    delete pendingConfigs[k];
  }
  try {
    await setSetting("configs", all);
  } catch ( err ) {
    console.error(`${MODULE_ID} | não consegui guardar as configurações`, err);
  }
}

export function forgetConfig(effectId) {
  delete pendingConfigs[effectId];
  const all = foundry.utils.deepClone(getSetting("configs") ?? {});
  if ( !(effectId in all) ) return Promise.resolve();
  delete all[effectId];
  return setSetting("configs", all);
}

export function presets() {
  const list = getSetting("presets");
  return Array.isArray(list) ? list.filter(p => p && typeof p === "object" && getEffect(p.fx)) : [];
}

export function savePresets(list) {
  return setSetting("presets", list);
}
