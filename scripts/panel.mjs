/**
 * Painel do mestre: escolher a tela, editar tudo, ver a prévia ao vivo e mandar para os jogadores.
 * ApplicationV2 sem templates: o esqueleto é montado uma vez e as partes são redesenhadas à mão.
 */
import { play } from "./core.mjs";
import { EFFECTS, getEffect, groups } from "./effects/index.mjs";
import { FONT_STACKS, SECTIONS, choicesOf, defaultsOf, fieldsOf, normalize, timingOf, toHex6 } from "./fields.mjs";
import { env } from "./env.mjs";
import {
  MODULE_ID, MODULE_TITLE, flushConfigs, forgetConfig, getSetting, isGM, otherActiveUsers, presets, previewForMe,
  rememberConfig, savePresets, savedConfig, setSetting, showForAll, stopForAll
} from "./net.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const APP_ID = `${MODULE_ID}-painel`;
const REPLAY_GAP = 700;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
}

function fold(s) {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function seconds(ms) {
  return `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;
}

function filePicker() {
  return foundry.applications?.apps?.FilePicker?.implementation ?? foundry.applications?.apps?.FilePicker ?? globalThis.FilePicker ?? null;
}

/** Fontes que o Foundry conhece (as do núcleo e as que o mundo adicionou). */
function foundryFonts() {
  try {
    const FC = foundry.applications?.settings?.menus?.FontConfig;
    const list = FC?.getAvailableFonts?.() ?? Object.keys(CONFIG.fontDefinitions ?? {});
    return [...new Set(list)].sort((a, b) => a.localeCompare(b));
  } catch ( err ) {
    return [];
  }
}

export class TakeYourTimePanel extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: APP_ID,
    classes: ["take-your-time", "tyt-app"],
    window: { title: `${MODULE_TITLE}: telas de transição`, icon: "fa-solid fa-hourglass-half", resizable: true },
    position: { width: 1120, height: 800 }
  };

  static get instance() {
    return foundry.applications.instances.get(APP_ID) ?? null;
  }

  static open(effectId = null) {
    if ( !isGM() ) {
      ui.notifications.warn(`${MODULE_TITLE}: só o mestre usa o painel.`);
      return null;
    }
    let app = TakeYourTimePanel.instance;
    if ( !app ) {
      const width = Math.min(1160, window.innerWidth - 40);
      const height = Math.min(840, window.innerHeight - 30);
      app = new TakeYourTimePanel({ position: { width, height, left: (window.innerWidth - width) / 2, top: Math.max(8, (window.innerHeight - height) / 2) } });
      if ( effectId ) app.fxId = effectId;
      app.render({ force: true });
    }
    else {
      app.bringToFront?.();
      if ( effectId ) app.select(effectId);
    }
    return app;
  }

  constructor(options = {}) {
    super(options);
    const last = getSetting("lastEffect");
    this.fxId = getEffect(last) ? last : EFFECTS[0].id;
    this.values = {};
    this.seed = Math.floor(Math.random() * 2 ** 31);
    this.excluded = new Set();
    this.query = "";
    this.previewRun = null;
    this.previewToken = 0;
    this.restartTimer = null;
  }

  async _renderHTML() {
    this.root ??= this.buildShell();
    return this.root;
  }

  _replaceHTML(result, content) {
    if ( result.parentElement !== content ) content.replaceChildren(result);
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if ( this.bound ) return;
    this.bound = true;
    this.root.addEventListener("click", ev => this.onClick(ev));
    this.root.addEventListener("input", ev => this.onInput(ev, false));
    this.root.addEventListener("change", ev => this.onInput(ev, true));
    this.onUsers = () => this.renderRecipients();
    Hooks.on("userConnected", this.onUsers);
    /* a lista de cenas acompanha cenas criadas, renomeadas, ativadas ou apagadas */
    this.onScenes = () => this.refreshScenes();
    this.sceneHooks = ["createScene", "updateScene", "deleteScene"].map(name => [name, Hooks.on(name, this.onScenes)]);
    this.renderList();
    this.select(this.fxId, { force: true });
  }

  async _onClose(options) {
    this.stopPreview();
    clearTimeout(this.restartTimer);
    if ( this.onUsers ) Hooks.off("userConnected", this.onUsers);
    for ( const [name, id] of this.sceneHooks ?? [] ) Hooks.off(name, id);
    flushConfigs();
    return super._onClose(options);
  }

  /* ---------- esqueleto ---------- */

  buildShell() {
    const root = document.createElement("div");
    root.className = "tyt-panel";
    root.innerHTML = `
      <aside class="tp-side">
        <label class="tp-search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-role="search" placeholder="Procurar tela" aria-label="Procurar tela"></label>
        <div class="tp-list" data-role="list"></div>
      </aside>
      <section class="tp-main">
        <header class="tp-head">
          <div class="tp-head-text"><h2 data-role="title"></h2><p data-role="hint"></p></div>
        </header>
        <div class="tp-body">
          <div class="tp-preview-col">
            <div class="tp-stage" data-role="stage"></div>
            <div class="tp-stage-bar">
              <button type="button" data-action="replay" data-tooltip="Ver a prévia de novo"><i class="fa-solid fa-rotate-right"></i></button>
              <button type="button" data-action="reseed" data-tooltip="Sortear outro cenário (nuvens, estrelas, manchas…). Os jogadores veem o mesmo da prévia."><i class="fa-solid fa-dice"></i></button>
              <span class="tp-timing" data-role="timing"></span>
            </div>
            <div class="tp-recipients">
              <div class="tp-label">Quem vê</div>
              <div class="tp-chips" data-role="recipients"></div>
              <p class="tp-scene-note" data-role="scene-note" hidden></p>
            </div>
            <div class="tp-actions">
              <button type="button" class="tp-btn" data-action="me"><i class="fa-solid fa-eye"></i> Prévia só para mim</button>
              <button type="button" class="tp-btn tp-btn--go" data-action="all"><i class="fa-solid fa-tower-broadcast"></i> Mostrar para todos</button>
              <button type="button" class="tp-btn tp-btn--stop" data-action="stop"><i class="fa-solid fa-stop"></i> Encerrar para todos</button>
            </div>
            <div class="tp-actions tp-actions--small">
              <button type="button" class="tp-btn" data-action="favorite"><i class="fa-solid fa-star"></i> Salvar como favorito</button>
              <button type="button" class="tp-btn" data-action="reset"><i class="fa-solid fa-arrow-rotate-left"></i> Restaurar padrão</button>
            </div>
          </div>
          <form class="tp-form" data-role="form" autocomplete="off"></form>
        </div>
      </section>`;
    root.querySelector("form").addEventListener("submit", ev => ev.preventDefault());
    return root;
  }

  get fx() {
    return getEffect(this.fxId);
  }

  $(role) {
    return this.root?.querySelector(`[data-role="${role}"]`);
  }

  /* ---------- lista ---------- */

  renderList() {
    const list = this.$("list");
    if ( !list ) return;
    const q = fold(this.query);
    const match = fx => !q || fold(`${fx.label} ${fx.group} ${fx.hint}`).includes(q);
    let html = "";
    const favs = presets().filter(p => !q || fold(`${p.name} ${getEffect(p.fx)?.label}`).includes(q));
    if ( favs.length ) {
      html += `<div class="tp-group"><h3><i class="fa-solid fa-star"></i> Favoritos</h3>`;
      for ( const p of favs ) {
        const fx = getEffect(p.fx);
        html += `<div class="tp-item tp-item--fav" data-action="load-preset" data-preset="${esc(p.id)}">
          <i class="${esc(fx.icon)} tp-icon"></i><span class="tp-name">${esc(p.name)}<small>${esc(fx.label)}</small></span>
          <button type="button" class="tp-mini" data-action="play-preset" data-preset="${esc(p.id)}" data-tooltip="Mostrar para todos agora"><i class="fa-solid fa-play"></i></button>
          <button type="button" class="tp-mini" data-action="delete-preset" data-preset="${esc(p.id)}" data-tooltip="Apagar favorito"><i class="fa-solid fa-xmark"></i></button>
        </div>`;
      }
      html += "</div>";
    }
    for ( const [group, list2] of groups() ) {
      const items = list2.filter(match);
      if ( !items.length ) continue;
      html += `<div class="tp-group"><h3>${esc(group)}</h3>`;
      for ( const fx of items ) {
        html += `<div class="tp-item${fx.id === this.fxId ? " is-active" : ""}" data-action="select" data-fx="${esc(fx.id)}" role="button" tabindex="0">
          <i class="${esc(fx.icon)} tp-icon"></i><span class="tp-name">${esc(fx.label)}</span></div>`;
      }
      html += "</div>";
    }
    if ( !html ) html = `<p class="tp-empty">Nada com “${esc(this.query)}”.</p>`;
    list.innerHTML = html;
  }

  /* ---------- seleção e formulário ---------- */

  select(effectId, { force = false } = {}) {
    if ( !getEffect(effectId) || (!force && effectId === this.fxId) ) return;
    this.fxId = effectId;
    setSetting("lastEffect", effectId).catch(() => null);
    if ( !this.values[effectId] ) this.values[effectId] = { ...defaultsOf(this.fx), ...(savedConfig(effectId) ?? {}) };
    this.values[effectId] = normalize(this.fx, this.values[effectId]);
    this.renderList();
    this.renderHead();
    this.renderForm();
    this.renderRecipients();
    this.renderTiming();
    this.restartPreview(0);
  }

  renderHead() {
    const fx = this.fx;
    this.$("title").innerHTML = `<i class="${esc(fx.icon)}"></i> ${esc(fx.label)}`;
    this.$("hint").textContent = fx.hint ?? "";
  }

  renderForm() {
    const form = this.$("form");
    const fx = this.fx;
    const v = this.values[this.fxId];
    const bySection = new Map();
    for ( const f of fieldsOf(fx) ) {
      if ( !bySection.has(f.section) ) bySection.set(f.section, []);
      bySection.get(f.section).push(f);
    }
    let html = "";
    for ( const [section, fields] of bySection ) {
      html += `<fieldset class="tp-section"><legend>${esc(SECTIONS[section] ?? section)}</legend>`;
      for ( const f of fields ) html += this.fieldHTML(f, v[f.key]);
      html += "</fieldset>";
    }
    form.innerHTML = html;
    this.syncDependent();
  }

  fieldHTML(f, value) {
    const id = `${APP_ID}-${f.key}`;
    const hint = f.hint ? `<p class="tp-hint">${esc(f.hint)}</p>` : "";
    const label = `<label class="tp-field-label" for="${id}">${esc(f.label)}</label>`;
    let control = "";
    switch ( f.type ) {
      case "textarea":
        control = `<textarea id="${id}" data-key="${f.key}" rows="4" maxlength="${f.max ?? 900}">${esc(value)}</textarea>`;
        break;
      case "number": {
        const unit = f.unit ? `<span class="tp-unit">${esc(f.unit)}</span>` : "";
        control = `<div class="tp-range"><input type="range" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step ?? 1}" value="${esc(value)}" aria-label="${esc(f.label)}">
          <input type="number" id="${id}" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step ?? 1}" value="${esc(value)}">${unit}</div>`;
        break;
      }
      case "boolean":
        return `<div class="tp-field tp-field--check"><label class="tp-check"><input type="checkbox" id="${id}" data-key="${f.key}" ${value ? "checked" : ""}><span>${esc(f.label)}</span></label>${hint}</div>`;
      case "color": {
        const auto = f.optional ? `<label class="tp-check tp-check--inline"><input type="checkbox" data-auto="${f.key}" ${value ? "" : "checked"}><span>Automática</span></label>` : "";
        const hex = toHex6(value || f.default || this.sampleColor(f), "#888888");
        control = `<div class="tp-color"><input type="color" id="${id}" data-key="${f.key}" value="${hex}" ${f.optional && !value ? "disabled" : ""}>
          <input type="text" data-key="${f.key}" data-color-text value="${esc(value)}" placeholder="${f.optional ? "automática" : "#rrggbb"}" maxlength="40" ${f.optional && !value ? "disabled" : ""}>${auto}</div>`;
        break;
      }
      case "select": {
        const opts = Object.entries(choicesOf(f)).map(([k, l]) => `<option value="${esc(k)}" ${k === value ? "selected" : ""}>${esc(l)}</option>`).join("");
        control = `<select id="${id}" data-key="${f.key}">${opts}</select>`;
        break;
      }
      case "image":
      case "audio": {
        const icon = f.type === "image" ? "fa-image" : "fa-music";
        const test = f.type === "audio" ? `<button type="button" class="tp-mini" data-action="test-sound" data-field="${f.key}" data-tooltip="Ouvir só aqui"><i class="fa-solid fa-volume-high"></i></button>` : "";
        control = `<div class="tp-file"><input type="text" id="${id}" data-key="${f.key}" value="${esc(value)}" placeholder="caminho ou URL" maxlength="${f.max ?? 2048}">
          <button type="button" class="tp-mini" data-action="browse" data-field="${f.key}" data-type="${f.type}" data-tooltip="Escolher arquivo"><i class="fa-solid ${icon}"></i></button>${test}
          <button type="button" class="tp-mini" data-action="clear" data-field="${f.key}" data-tooltip="Limpar"><i class="fa-solid fa-eraser"></i></button></div>`;
        break;
      }
      case "font": {
        const listId = `${id}-fonts`;
        const stacks = Object.values(FONT_STACKS).map(s => `<option value="${esc(s)}"></option>`).join("");
        const fonts = foundryFonts().map(n => `<option value="${esc(`"${n}", sans-serif`)}">${esc(n)}</option>`).join("");
        control = `<input type="text" id="${id}" data-key="${f.key}" list="${listId}" value="${esc(value)}" maxlength="${f.max ?? 200}"><datalist id="${listId}">${stacks}${fonts}</datalist>`;
        break;
      }
      default:
        control = `<input type="text" id="${id}" data-key="${f.key}" value="${esc(value)}" maxlength="${f.max ?? 200}">`;
    }
    const wide = ["textarea", "image", "audio", "font"].includes(f.type) || f.key === "titulo" || f.key === "subtitulo" ? " tp-field--wide" : "";
    return `<div class="tp-field${wide}" data-field="${f.key}">${label}${control}${hint}</div>`;
  }

  /** Cor de partida de uma cor opcional: a que o efeito usaria no automático. */
  sampleColor(f) {
    let c = f.sample;
    if ( typeof c === "function" ) {
      try { c = c(this.values[this.fxId] ?? {}); } catch ( err ) { c = null; }
    }
    return toHex6(c || f.default || "", "#888888");
  }

  /** Campos que só fazem sentido com outro ligado ficam apagados. */
  syncDependent() {
    const v = this.values[this.fxId];
    const dim = (key, off) => this.root.querySelector(`.tp-field[data-field="${key}"]`)?.classList.toggle("is-dim", !!off);
    dim("somRepetir", !v.som);
    dim("volume", !v.som);
    dim("duracao", false);
    dim("cenaQuando", !v.cena);
    this.renderSceneNote();
    /* cor automática: o seletor apagado mostra a cor que o efeito vai usar agora */
    for ( const f of fieldsOf(this.fx) ) {
      if ( f.type !== "color" || !f.optional || v[f.key] ) continue;
      const picker = this.root.querySelector(`.tp-field[data-field="${f.key}"] input[type=color]`);
      if ( picker ) picker.value = this.sampleColor(f);
    }
    const durHint = this.root.querySelector(`.tp-field[data-field="duracao"] .tp-field-label`);
    if ( durHint ) durHint.dataset.note = v.ateEncerrar ? "vale só para a prévia" : "";
  }

  /** Aviso perto dos botões: para onde todos vão ao mostrar a tela. */
  renderSceneNote() {
    const note = this.$("scene-note");
    if ( !note ) return;
    const v = this.values[this.fxId] ?? {};
    const field = fieldsOf(this.fx).find(f => f.key === "cena");
    const known = v.cena && field && Object.hasOwn(choicesOf(field), v.cena);
    note.hidden = !known;
    if ( !known ) return;
    const name = globalThis.game?.scenes?.get(v.cena)?.name || choicesOf(field)[v.cena];
    const when = v.cenaQuando === "depois" ? "depois que a tela sumir" : "enquanto a tela cobre tudo";
    note.innerHTML = `<i class="fa-solid fa-map-location-dot"></i> <span></span>`;
    note.querySelector("span").textContent = `“Mostrar para todos” leva todos para a cena “${name}”, ${when}.`;
  }

  /** Refaz as opções do campo de cena sem redesenhar o formulário (e esquece cena apagada). */
  refreshScenes() {
    const fx = this.fx;
    const field = fieldsOf(fx).find(f => f.key === "cena");
    const select = this.root?.querySelector(`select[data-key="cena"]`);
    if ( !field || !select ) return;
    const v = this.values[this.fxId];
    const choices = choicesOf(field);
    select.innerHTML = Object.entries(choices).map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join("");
    if ( Object.hasOwn(choices, v.cena) ) {
      select.value = v.cena;
      this.renderSceneNote();
    }
    else {
      select.value = "";
      this.setValue("cena", "", 100);
    }
  }

  renderTiming() {
    const el = this.$("timing");
    if ( !el ) return;
    const fx = this.fx;
    const o = normalize(fx, this.values[this.fxId]);
    const t = timingOf(fx, o);
    const hold = t.infinite ? "até você encerrar" : seconds(t.hold);
    let text = `Entrada ${seconds(t.enter)} · Espera ${hold} · Saída ${seconds(t.exit)}`;
    const base = typeof fx.timing === "function" ? fx.timing(o) : fx.timing;
    if ( !t.infinite && base && (base.enter + base.exit) * o.transicao > o.duracao * 1000 + 1 ) text += " · entrada e saída encurtadas para caber";
    const pt = timingOf(fx, o, { preview: true });
    if ( pt.shortened ) text += " · a prévia encurta a espera";
    el.textContent = text;
  }

  renderRecipients() {
    const box = this.$("recipients");
    if ( !box ) return;
    const users = otherActiveUsers();
    const gmSees = getSetting("gmSees") !== false;
    let html = `<button type="button" class="tp-chip${gmSees ? " is-on" : ""}" data-action="toggle-self"><i class="fa-solid fa-crown"></i> Eu também</button>`;
    if ( !users.length ) html += `<span class="tp-none">Nenhum jogador conectado.</span>`;
    for ( const u of users ) {
      const on = !this.excluded.has(u.id);
      html += `<button type="button" class="tp-chip${on ? " is-on" : ""}" data-action="toggle-user" data-user="${esc(u.id)}" style="--chip:${esc(u.color?.css ?? u.color ?? "#888")}"><span class="tp-dot"></span>${esc(u.name)}</button>`;
    }
    box.innerHTML = html;
  }

  /* ---------- prévia ---------- */

  stopPreview() {
    this.previewToken += 1;
    clearTimeout(this.replayTimer);
    if ( this.previewRun ) {
      this.previewRun.destroy();
      this.previewRun = null;
    }
  }

  restartPreview(delay = 380) {
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => this.startPreview(), delay);
  }

  async startPreview() {
    this.stopPreview();
    const stage = this.$("stage");
    if ( !stage || !this.rendered ) return;
    const token = this.previewToken;
    try {
      const run = await play(this.fxId, this.values[this.fxId], { container: stage, preview: true, seed: this.seed });
      if ( token !== this.previewToken ) {
        run.destroy();
        return;
      }
      this.previewRun = run;
      run.done.then(() => {
        if ( token !== this.previewToken || !this.rendered ) return;
        this.previewRun = null;
        this.replayTimer = setTimeout(() => {
          if ( token === this.previewToken ) this.startPreview();
        }, REPLAY_GAP);
      });
    } catch ( err ) {
      console.error(`${MODULE_ID} | prévia`, err);
      stage.textContent = `A prévia falhou: ${err.message}`;
    }
  }

  /* ---------- eventos ---------- */

  onInput(ev, committed) {
    const t = ev.target;
    if ( t.dataset.role === "search" ) {
      this.query = t.value;
      this.renderList();
      return;
    }
    if ( t.dataset.auto ) {
      const key = t.dataset.auto;
      const f = fieldsOf(this.fx).find(x => x.key === key);
      const row = t.closest(".tp-field");
      const picker = row.querySelector("input[type=color]");
      const text = row.querySelector("[data-color-text]");
      picker.disabled = text.disabled = t.checked;
      this.setValue(key, t.checked ? "" : (text.value || this.sampleColor(f)));
      if ( !t.checked && !text.value ) text.value = picker.value;
      return;
    }
    const key = t.dataset.key;
    if ( !key ) return;
    const f = fieldsOf(this.fx).find(x => x.key === key);
    if ( !f ) return;
    let value;
    if ( f.type === "boolean" ) value = t.checked;
    else if ( f.type === "number" ) {
      if ( t.value === "" ) return;
      value = Number(t.value);
      for ( const other of this.root.querySelectorAll(`[data-key="${key}"]`) ) if ( other !== t ) other.value = t.value;
    }
    else if ( f.type === "color" ) {
      value = t.value.trim();
      const row = t.closest(".tp-field");
      if ( t.type === "color" ) row.querySelector("[data-color-text]").value = value;
      else if ( committed || /^#[0-9a-f]{6}$/i.test(value) ) row.querySelector("input[type=color]").value = toHex6(value, row.querySelector("input[type=color]").value);
      if ( !committed && t.type !== "color" && !/^#[0-9a-f]{3,8}$/i.test(value) ) return;
    }
    else value = t.value;
    /* texto: atualiza a cada letra, mas a prévia só recomeça depois de uma pausa */
    this.setValue(key, value, f.type === "text" || f.type === "textarea" || f.type === "font" ? 650 : 300);
  }

  setValue(key, value, delay = 300) {
    const v = this.values[this.fxId];
    v[key] = value;
    this.values[this.fxId] = normalize(this.fx, v);
    rememberConfig(this.fxId, this.values[this.fxId]);
    this.syncDependent();
    this.renderTiming();
    this.restartPreview(delay);
  }

  async onClick(ev) {
    const el = ev.target.closest("[data-action]");
    if ( !el || !this.root.contains(el) ) return;
    const action = el.dataset.action;
    if ( el.tagName === "BUTTON" ) ev.preventDefault();
    try {
      switch ( action ) {
        case "select": return this.select(el.dataset.fx);
        case "replay": return this.startPreview();
        case "reseed":
          this.seed = Math.floor(Math.random() * 2 ** 31);
          return this.startPreview();
        case "me": return previewForMe(this.fxId, this.values[this.fxId], this.seed);
        case "all": return this.sendAll(this.fxId, this.values[this.fxId], this.seed);
        case "stop": return stopForAll();
        case "toggle-self":
          await setSetting("gmSees", getSetting("gmSees") === false);
          return this.renderRecipients();
        case "toggle-user": {
          const id = el.dataset.user;
          if ( this.excluded.has(id) ) this.excluded.delete(id);
          else this.excluded.add(id);
          return this.renderRecipients();
        }
        case "reset": return this.resetEffect();
        case "favorite": return this.saveFavorite();
        case "load-preset":
          if ( ev.target.closest(".tp-mini") ) return;
          return this.loadPreset(el.dataset.preset);
        case "play-preset": {
          ev.stopPropagation();
          const p = presets().find(x => x.id === el.dataset.preset);
          if ( p ) return this.sendAll(p.fx, p.o, null);
          return;
        }
        case "delete-preset":
          ev.stopPropagation();
          return this.deletePreset(el.dataset.preset);
        case "browse": return this.browse(el.dataset.field, el.dataset.type);
        case "clear": return this.setFieldText(el.dataset.field, "");
        case "test-sound": {
          const src = this.values[this.fxId][el.dataset.field];
          if ( src && env.playSound ) env.playSound(env.resolvePath(src), this.values[this.fxId].volume, false);
          return;
        }
      }
    } catch ( err ) {
      console.error(`${MODULE_ID} |`, err);
      ui.notifications.error(`${MODULE_TITLE}: ${err.message}`);
    }
  }

  async sendAll(fxId, values, seed) {
    const users = otherActiveUsers().filter(u => !this.excluded.has(u.id));
    const includeSelf = getSetting("gmSees") !== false;
    if ( !users.length && !includeSelf ) {
      ui.notifications.info(`${MODULE_TITLE}: ninguém foi marcado para ver a tela.`);
      return;
    }
    const res = await showForAll(fxId, values, { users, includeSelf, seed });
    if ( !users.length ) ui.notifications.info(`${MODULE_TITLE}: nenhum jogador conectado; a tela apareceu só para você.`);
    return res;
  }

  setFieldText(key, value) {
    const input = this.root.querySelector(`.tp-field[data-field="${key}"] input[type=text]`);
    if ( input ) input.value = value;
    this.setValue(key, value, 100);
  }

  browse(key, type) {
    const FP = filePicker();
    if ( !FP ) return ui.notifications.warn(`${MODULE_TITLE}: o seletor de arquivos não está disponível.`);
    const picker = new FP({ type, current: this.values[this.fxId][key] || "", callback: path => this.setFieldText(key, path) });
    return picker.browse?.() ?? picker.render({ force: true });
  }

  async resetEffect() {
    const ok = await DialogV2.confirm({
      window: { title: "Restaurar padrão" },
      content: `<p>Voltar todos os campos de <strong>${esc(this.fx.label)}</strong> para o padrão?</p>`,
      rejectClose: false
    });
    if ( !ok ) return;
    this.values[this.fxId] = defaultsOf(this.fx);
    await forgetConfig(this.fxId);
    this.renderForm();
    this.renderTiming();
    this.restartPreview(0);
  }

  async saveFavorite() {
    const fx = this.fx;
    const suggested = this.values[this.fxId].titulo || fx.label;
    const name = await DialogV2.prompt({
      window: { title: "Salvar como favorito" },
      content: `<label style="display:flex;flex-direction:column;gap:4px">Nome do favorito<input type="text" name="nome" maxlength="60" value="${esc(suggested)}" autofocus></label>`,
      ok: { label: "Salvar", callback: (event, button) => button.form.elements.nome.value.trim() },
      rejectClose: false
    });
    if ( !name ) return;
    const list = presets();
    list.push({ id: foundry.utils.randomID(), name: name.slice(0, 60), fx: this.fxId, o: foundry.utils.deepClone(this.values[this.fxId]) });
    await savePresets(list);
    this.renderList();
    ui.notifications.info(`${MODULE_TITLE}: favorito “${name}” salvo.`);
  }

  loadPreset(id) {
    const p = presets().find(x => x.id === id);
    if ( !p ) return;
    const fx = getEffect(p.fx);
    this.values[p.fx] = normalize(fx, p.o);
    rememberConfig(p.fx, this.values[p.fx]);
    this.select(p.fx, { force: true });
  }

  async deletePreset(id) {
    const list = presets();
    const p = list.find(x => x.id === id);
    if ( !p ) return;
    const ok = await DialogV2.confirm({ window: { title: "Apagar favorito" }, content: `<p>Apagar o favorito <strong>${esc(p.name)}</strong>?</p>`, rejectClose: false });
    if ( !ok ) return;
    await savePresets(list.filter(x => x.id !== id));
    this.renderList();
  }
}

/** Entrada no menu de configurações do módulo: só abre o painel. */
export class PanelLauncher extends ApplicationV2 {
  async render() {
    TakeYourTimePanel.open();
    return this;
  }
}
