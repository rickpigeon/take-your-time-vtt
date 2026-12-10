/**
 * Ponte entre o motor (sem Foundry) e o Foundry. main.mjs preenche estas funções no init;
 * no teste fora do Foundry elas ficam com os valores padrão abaixo.
 */
export const env = {
  /** (src, volume, loop) => Promise<{stop(fadeMs)}>|null */
  playSound: null,
  /** (key, variant) => caminho do som de porta do Foundry ou null */
  doorSound: null,
  /** () => { chave: rótulo } dos sons de porta do Foundry (CONFIG.Wall.doorSounds) */
  doorSoundChoices: () => ({}),
  /** () => { id: nome } das cenas do mundo, para o campo "Levar todos para a cena" */
  sceneChoices: () => ({}),
  isGM: () => false,
  /** chamado pelo botão de encerrar que aparece só para o mestre */
  onGMStop: null,
  /** caminhos relativos do Foundry (ex.: worlds/x/img.webp) viram URL */
  resolvePath: p => p
};

export function configure(options = {}) {
  Object.assign(env, options);
}
