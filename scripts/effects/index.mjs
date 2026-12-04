/**
 * Lista de efeitos. A ordem daqui é a ordem do painel; "group" agrupa na lista.
 */
import takeYourTime from "./take-your-time.mjs";
import porta from "./porta.mjs";
import portal from "./portal.mjs";
import corredor from "./corredor.mjs";
import nave from "./nave.mjs";
import salto from "./salto.mjs";
import sinal from "./sinal.mjs";
import barco from "./barco.mjs";
import dirigivel from "./dirigivel.mjs";
import fogueira from "./fogueira.mjs";
import mapa from "./mapa.mjs";
import ampulheta from "./ampulheta.mjs";
import ciclo from "./ciclo.mjs";
import clima from "./clima.mjs";
import nevoa from "./nevoa.mjs";
import revoada from "./revoada.mjs";
import cortina from "./cortina.mjs";
import nanquim from "./nanquim.mjs";
import mosaico from "./mosaico.mjs";
import livro from "./livro.mjs";

export const EFFECTS = Object.freeze([
  takeYourTime,
  porta,
  portal,
  corredor,
  nave,
  salto,
  sinal,
  barco,
  dirigivel,
  mapa,
  fogueira,
  ampulheta,
  ciclo,
  clima,
  nevoa,
  revoada,
  cortina,
  nanquim,
  mosaico,
  livro
]);

const byId = new Map(EFFECTS.map(fx => [fx.id, fx]));

export function getEffect(id) {
  return byId.get(id) ?? null;
}

export function groups() {
  const out = new Map();
  for ( const fx of EFFECTS ) {
    if ( !out.has(fx.group) ) out.set(fx.group, []);
    out.get(fx.group).push(fx);
  }
  return out;
}
