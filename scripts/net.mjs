/**
 * Ponte com o Foundry: mandar a tela para os jogadores, encerrar, e guardar as configurações
 * do mestre (últimos valores de cada efeito e favoritos).
 */
import { GATE_MAX_MS, play, stopLocal } from "./core.mjs";
import { getEffect } from "./effects/index.mjs";
import { normalize, timingOf } from "./fields.mjs";

export const MODULE_ID = "take-your-time";
export const MODULE_TITLE = "Take Your Time";
export const QUERY_PLAY = `${MODULE_ID}.play`;
export const QUERY_STOP = `${MODULE_ID}.stop`;
export const QUERY_VIEW = `${MODULE_ID}.view`;
const QUERY_TIMEOUT = 15000;
/** Quanto o mestre espera os jogadores confirmarem que a tela começou antes de contar a entrada. */
const START_WAIT_MS = 2500;
/** Folga depois da saída, no modo "depois que a tela sumir". */
const AFTER_MARGIN_MS = 250;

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
  const scene = o.cena ? game.scenes.get(o.cena) : null;
  const behind = !!scene && o.cenaQuando !== "depois";
  /* data.scene avisa cada cliente para segurar a saída até a cena nova aparecer */
  const data = { from: game.user.id, fx: effectId, o, seed: Number.isFinite(seed) ? seed : newSeed(), scene: behind ? scene.id : null };
  const targets = (users ?? otherActiveUsers()).filter(u => u?.active && !u.isSelf);
  /* uma tela nova substitui a anterior, inclusive a troca de cena que ela ainda ia fazer */
  cancelSceneJob();
  const job = scene ? (sceneJob = { sceneId: scene.id, when: behind ? "coberta" : "depois", t: timingOf(fx, o), timer: null, stopped: false }) : null;
  /* User#query existe desde a v13 (User.queryMany só na v14), então uma consulta por jogador */
  const pending = Promise.allSettled(targets.map(u => u.query(QUERY_PLAY, data, { timeout: QUERY_TIMEOUT })));
  if ( includeSelf ) {
    play(effectId, o, { seed: data.seed, exitGate: gateFor(data.scene) }).catch(err => console.error(`${MODULE_ID} |`, err));
  }
  if ( job ) {
    /* a resposta de cada jogador chega depois que a tela dele começou; quem demorar não segura os outros */
    Promise.race([pending, new Promise(resolve => setTimeout(resolve, START_WAIT_MS))]).then(() => {
      if ( sceneJob !== job || job.stopped ) return;
      if ( job.when === "coberta" ) armSceneJob(job, job.t.enter);
      else if ( !job.t.infinite ) armSceneJob(job, job.t.total + AFTER_MARGIN_MS);
    });
  }
  const settled = await pending;
  const failed = targets.filter((u, i) => settled[i].status === "rejected" || settled[i].value === false).map(u => u.name);
  if ( failed.length ) {
    ui.notifications.warn(`${MODULE_TITLE}: a tela não chegou para ${failed.join(", ")}.`);
    console.warn(`${MODULE_ID} | não chegou para`, failed, settled);
  }
  return { sent: targets.length - failed.length, failed };
}

/** Encerra a tela de todo mundo (com a animação de saída). Uma troca de cena pendente acontece mesmo assim. */
export async function stopForAll() {
  if ( !isGM() ) return;
  /*
   * Por trás da tela, a troca segue no horário (fim da entrada): a saída de cada um espera a cena
   * nova, então ninguém vê a troca pela tela ainda entrando. Depois: troca quando a saída acabar.
   */
  const job = sceneJob;
  if ( job?.when === "depois" ) {
    job.stopped = true;
    armSceneJob(job, job.t.exit + AFTER_MARGIN_MS);
  }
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
    const sceneId = typeof data.scene === "string" && data.scene.length <= 64 ? data.scene : null;
    await play(data.fx, data.o, { seed: Number(data.seed), exitGate: gateFor(sceneId) });
    return true;
  };
  CONFIG.queries[QUERY_STOP] = async data => {
    if ( !fromGM(data) ) return false;
    stopLocal();
    return true;
  };
  /* só a cena ativa, que todo jogador pode ver: traz de volta quem estava olhando outra */
  CONFIG.queries[QUERY_VIEW] = async data => {
    if ( !fromGM(data) ) return false;
    const scene = game.scenes.get(data?.scene);
    if ( !scene?.active ) return false;
    if ( !scene.isView ) scene.view().catch(err => console.error(`${MODULE_ID} | cena`, err));
    return true;
  };
}

/* ---------- troca de cena ---------- */

/** A troca de cena que a última tela vai fazer (só no cliente do mestre). */
let sceneJob = null;

function cancelSceneJob() {
  if ( sceneJob ) clearTimeout(sceneJob.timer);
  sceneJob = null;
}

function armSceneJob(job, delay) {
  if ( sceneJob !== job ) return;
  clearTimeout(job.timer);
  job.timer = setTimeout(() => runSceneJob(job), Math.max(0, delay));
}

function runSceneJob(job) {
  if ( sceneJob !== job ) return;
  clearTimeout(job.timer);
  sceneJob = null;
  goToScene(job.sceneId);
}

/**
 * Leva todos para a cena: ativa a cena, como o menu de cenas faz. Se ela já está ativa,
 * só traz quem está olhando outra cena (o mestre inclusive).
 */
export async function goToScene(sceneId) {
  const scene = game.scenes.get(sceneId);
  if ( !scene ) {
    ui.notifications.warn(`${MODULE_TITLE}: a cena escolhida não existe mais.`);
    return false;
  }
  try {
    if ( !scene.active ) {
      await scene.activate();
      return true;
    }
    const tasks = otherActiveUsers()
      .filter(u => u.viewedScene !== scene.id)
      .map(u => u.query(QUERY_VIEW, { from: game.user.id, scene: scene.id }, { timeout: QUERY_TIMEOUT }));
    if ( !scene.isView ) tasks.push(scene.view());
    await Promise.allSettled(tasks);
    return true;
  } catch ( err ) {
    console.error(`${MODULE_ID} | cena`, err);
    ui.notifications.error(`${MODULE_TITLE}: não consegui levar todos para a cena “${scene.name}”.`);
    return false;
  }
}

/** Este cliente já mostra a cena? Sem canvas (modo sem canvas) não há o que esperar. */
function sceneOnScreen(sceneId) {
  const c = globalThis.canvas;
  if ( !c?.initialized ) return true;
  return c.ready && !c.loading && c.scene?.id === sceneId;
}

/** Termina quando este cliente acaba de desenhar a cena (ou desiste depois de GATE_MAX_MS). */
export function waitForScene(sceneId) {
  if ( !sceneId || sceneOnScreen(sceneId) ) return Promise.resolve();
  return new Promise(resolve => {
    let hookId = null;
    const done = () => {
      clearTimeout(timer);
      if ( hookId !== null ) Hooks.off("canvasReady", hookId);
      resolve();
    };
    const timer = setTimeout(done, GATE_MAX_MS);
    hookId = Hooks.on("canvasReady", c => {
      if ( (c ?? globalThis.canvas)?.scene?.id === sceneId ) done();
    });
  });
}

function gateFor(sceneId) {
  return sceneId ? () => waitForScene(sceneId) : null;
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

/**
 * Guarda os valores de um efeito (agrupa várias mudanças seguidas numa gravação só).
 * A cena de destino não fica salva: numa próxima sessão, ninguém troca de cena sem querer.
 */
export function rememberConfig(effectId, values) {
  if ( !isGM() ) return;
  const copy = foundry.utils.deepClone(values);
  delete copy.cena;
  pendingConfigs[effectId] = copy;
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
