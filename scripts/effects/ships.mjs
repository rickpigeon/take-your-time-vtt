/**
 * Desenhos vetoriais originais das naves, barcos e dirigíveis (SVG em texto, sem nada do usuário).
 * As cores vêm de variáveis CSS para cada cenário poder iluminar do seu jeito.
 */
import { uid } from "../art.mjs";

/**
 * Marcação do desenho com ids próprios: duas telas abertas ao mesmo tempo (a prévia do
 * painel e a tela cheia) não podem dividir gradientes, senão uma usa as cores da outra.
 */
export function shipMarkup(model) {
  const k = uid("s");
  return model.svg.replace(/id="([^"]+)"/g, (m, id) => `id="${id}${k}"`).replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${id}${k})`);
}

/** Caça visto de lado, bico para a direita. viewBox 0 0 400 140. Motor em (34, 70). */
export const FIGHTER = {
  viewBox: "0 0 400 140",
  engine: { x: 34 / 400, y: 70 / 140, h: 26 / 140 },
  svg: `
<defs>
  <linearGradient id="nvHull" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="var(--nv-hull-hi, #d9e2ec)"/><stop offset=".55" stop-color="var(--nv-hull, #8796a8)"/><stop offset="1" stop-color="var(--nv-hull-lo, #39424e)"/>
  </linearGradient>
  <linearGradient id="nvGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8f4ff"/><stop offset=".5" stop-color="#2a90c8"/><stop offset="1" stop-color="#0b2a45"/></linearGradient>
</defs>
<path d="M150 80 L104 126 L150 128 L238 86 Z" fill="var(--nv-hull-lo, #39424e)"/>
<path d="M96 54 L58 12 L82 12 L146 52 Z" fill="var(--nv-hull, #8796a8)"/>
<path d="M40 70 L92 50 L250 43 L332 52 L394 68 L332 82 L250 90 L92 88 Z" fill="url(#nvHull)"/>
<path d="M244 46 Q288 26 334 53 L250 54 Z" fill="url(#nvGlass)"/>
<path d="M92 66 H300" stroke="var(--nv-accent, #ff6a3d)" stroke-width="5"/>
<path d="M120 50 V88 M200 45 V90 M300 50 V84" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>
<path d="M150 80 L118 116 L148 117 L214 86" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="1.2"/>
<rect x="22" y="56" width="22" height="28" rx="4" fill="#20262e"/>
<rect x="26" y="60" width="10" height="20" rx="3" fill="#0b0e12"/>
<circle class="nv-nav" cx="388" cy="69" r="2.6" fill="#ff4b4b"/>
<circle class="nv-nav nv-nav--b" cx="66" cy="14" r="2.4" fill="#7dffb2"/>`
};

/** Cargueiro visto de lado. viewBox 0 0 460 170. Motores em (30, 82) e (30, 120). */
export const FREIGHTER = {
  viewBox: "0 0 460 170",
  engine: { x: 26 / 460, y: 101 / 170, h: 64 / 170 },
  svg: `
<defs>
  <linearGradient id="nvHullF" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="var(--nv-hull-hi, #c9c2b3)"/><stop offset=".5" stop-color="var(--nv-hull, #7c7466)"/><stop offset="1" stop-color="var(--nv-hull-lo, #332f29)"/>
  </linearGradient>
</defs>
<path d="M36 64 H336 L404 78 L438 100 L404 124 L336 136 H36 Z" fill="url(#nvHullF)"/>
<g fill="var(--nv-accent, #c9662f)" stroke="rgba(0,0,0,.35)" stroke-width="1.5">
  <rect x="70" y="34" width="56" height="30"/><rect x="130" y="34" width="56" height="30" fill="#4f6d7a"/><rect x="190" y="34" width="56" height="30"/>
  <rect x="100" y="12" width="56" height="22" fill="#6b7f4a"/><rect x="160" y="12" width="56" height="22" fill="#4f6d7a"/>
</g>
<path d="M270 64 V30 H318 L338 64 Z" fill="var(--nv-hull, #7c7466)"/>
<path d="M286 36 H318 L330 52 H286 Z" fill="#9fe3ff" opacity=".85"/>
<path d="M36 100 H420" stroke="rgba(0,0,0,.3)" stroke-width="2"/>
<path d="M60 64 V136 M130 64 V136 M200 64 V136 M270 64 V136" stroke="rgba(0,0,0,.22)" stroke-width="1.5"/>
<rect x="14" y="70" width="26" height="26" rx="4" fill="#24211d"/><rect x="14" y="106" width="26" height="26" rx="4" fill="#24211d"/>
<rect x="18" y="74" width="12" height="18" rx="3" fill="#0b0a08"/><rect x="18" y="110" width="12" height="18" rx="3" fill="#0b0a08"/>
<circle class="nv-nav" cx="434" cy="100" r="3" fill="#ff4b4b"/>
<circle class="nv-nav nv-nav--b" cx="318" cy="30" r="2.6" fill="#7dffb2"/>`
};

/** Nave vista de trás (para o salto no hiperespaço). viewBox 0 0 300 170. */
export const REAR = {
  viewBox: "0 0 300 170",
  svg: `
<defs>
  <linearGradient id="nvRear" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e3e9f0"/><stop offset=".6" stop-color="#7f8b99"/><stop offset="1" stop-color="#2c333c"/>
  </linearGradient>
  <radialGradient id="nvEng"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="var(--nv-engine, #7fe0ff)"/><stop offset="1" stop-color="var(--nv-engine, #7fe0ff)" stop-opacity="0"/></radialGradient>
</defs>
<path d="M126 86 L14 120 L18 132 L132 110 Z" fill="#59636f"/>
<path d="M174 86 L286 120 L282 132 L168 110 Z" fill="#59636f"/>
<path d="M18 120 L8 100 L14 98 L28 117 Z" fill="#8a95a3"/>
<path d="M282 120 L292 100 L286 98 L272 117 Z" fill="#8a95a3"/>
<path d="M150 22 L190 70 L178 124 L122 124 L110 70 Z" fill="url(#nvRear)"/>
<path d="M150 22 L146 4 L154 4 Z" fill="#8a95a3"/>
<path d="M150 30 L176 68 L150 74 L124 68 Z" fill="#20313f" opacity=".85"/>
<path d="M122 124 L178 124" stroke="var(--nv-accent, #ff6a3d)" stroke-width="4"/>
<circle cx="133" cy="112" r="11" fill="#1a1f25"/><circle cx="167" cy="112" r="11" fill="#1a1f25"/>
<circle class="nv-eng" cx="133" cy="112" r="16" fill="url(#nvEng)"/>
<circle class="nv-eng" cx="167" cy="112" r="16" fill="url(#nvEng)"/>
<circle class="nv-nav" cx="16" cy="126" r="2.4" fill="#ff4b4b"/>
<circle class="nv-nav nv-nav--b" cx="284" cy="126" r="2.4" fill="#7dffb2"/>`
};

/** Galeão (silhueta com velas), proa para a direita. viewBox 0 0 420 360. Linha d'água em y = 300. */
export const GALLEON = {
  viewBox: "0 0 420 360",
  svg: `
<g class="bt-rigging" stroke="var(--bt-rope, rgba(30,20,10,.7))" stroke-width="1.2" fill="none">
  <path d="M120 40 L28 236 M210 18 L120 40 M210 18 L330 52 M330 52 L412 214 M120 40 L210 230 M210 18 L300 236"/>
</g>
<g fill="var(--bt-mast, #3a2616)">
  <rect x="117" y="38" width="6" height="210"/><rect x="207" y="16" width="7" height="230"/><rect x="327" y="50" width="6" height="190"/>
  <path d="M330 214 L414 196 L414 200 L332 220 Z"/>
</g>
<g class="bt-sails" fill="var(--bt-sail, #eee3c8)" stroke="var(--bt-sail-edge, rgba(90,70,40,.5))" stroke-width="1.2">
  <path d="M84 70 Q120 82 156 70 L162 132 Q120 146 80 132 Z"/>
  <path d="M78 144 Q120 158 164 144 L170 214 Q120 230 72 214 Z"/>
  <path d="M168 44 Q210 56 254 44 L260 112 Q210 128 162 112 Z"/>
  <path d="M160 124 Q210 140 262 124 L270 206 Q210 224 152 206 Z"/>
  <path d="M296 80 Q330 90 366 80 L370 136 Q330 148 292 136 Z"/>
  <path d="M290 146 Q330 158 372 146 L376 200 Q330 214 286 200 Z"/>
  <path d="M336 214 L408 200 L378 238 Z"/>
</g>
<path d="M120 22 L146 28 L120 34 Z M210 2 L240 9 L210 16 Z M330 36 L354 42 L330 48 Z" fill="var(--bt-flag, #b3261e)"/>
<path d="M20 232 L58 228 L60 246 L396 240 L414 222 L404 262 Q390 300 330 306 L92 306 Q40 300 28 262 Z" fill="var(--bt-hull, #4a2d17)"/>
<path d="M24 250 L400 244" stroke="var(--bt-trim, #c9a24a)" stroke-width="3"/>
<path d="M40 270 Q200 282 396 266" stroke="var(--bt-trim, #c9a24a)" stroke-width="2" fill="none" opacity=".7"/>
<g fill="var(--bt-window, #1a0f07)"><rect x="70" y="254" width="9" height="8"/><rect x="110" y="256" width="9" height="8"/><rect x="150" y="257" width="9" height="8"/><rect x="190" y="257" width="9" height="8"/><rect x="230" y="257" width="9" height="8"/><rect x="270" y="256" width="9" height="8"/><rect x="310" y="255" width="9" height="8"/></g>
<path d="M20 232 L18 206 L60 210 L58 228 Z" fill="var(--bt-hull, #4a2d17)"/>`
};

/** Barco voador: casco de madeira com rotores e hélice de popa, proa para a direita. viewBox 0 0 460 300. */
export const SKYSHIP = {
  viewBox: "0 0 460 300",
  svg: `
<defs>
  <linearGradient id="dgHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--dg-hull-hi, #9a6a3c)"/><stop offset="1" stop-color="var(--dg-hull, #4a2c15)"/></linearGradient>
  <linearGradient id="dgBrass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4b16"/><stop offset=".5" stop-color="#e2bb5c"/><stop offset="1" stop-color="#6a4b16"/></linearGradient>
</defs>
<g class="dg-envelope">
  <ellipse cx="236" cy="70" rx="168" ry="58" fill="var(--dg-env, #c8b9a0)"/>
  <path d="M80 70 Q236 -2 392 70 M80 70 Q236 142 392 70 M120 40 Q236 70 120 102 M350 40 Q236 70 350 102 M236 12 V128" stroke="rgba(60,40,20,.35)" stroke-width="2" fill="none"/>
  <path d="M68 70 L40 46 L46 70 L40 94 Z" fill="var(--dg-env-dark, #8f7c5e)"/>
  <path d="M120 120 L170 176 M236 128 L236 176 M352 120 L302 176" stroke="rgba(40,25,10,.7)" stroke-width="2"/>
</g>
<g class="dg-rotors">
  <rect x="146" y="118" width="6" height="58" fill="url(#dgBrass)"/><rect x="310" y="118" width="6" height="58" fill="url(#dgBrass)"/>
  <g class="dg-rotor" style="transform-origin:149px 118px"><ellipse cx="149" cy="118" rx="62" ry="5" fill="rgba(230,220,200,.35)"/><rect x="87" y="115" width="124" height="6" rx="3" fill="#3a2a18"/></g>
  <g class="dg-rotor dg-rotor--b" style="transform-origin:313px 118px"><ellipse cx="313" cy="118" rx="62" ry="5" fill="rgba(230,220,200,.35)"/><rect x="251" y="115" width="124" height="6" rx="3" fill="#3a2a18"/></g>
  <circle cx="149" cy="118" r="6" fill="url(#dgBrass)"/><circle cx="313" cy="118" r="6" fill="url(#dgBrass)"/>
</g>
<path d="M30 176 L120 176 L118 160 L360 168 L430 150 L440 158 L414 214 Q396 252 330 258 L120 258 Q60 250 42 214 Z" fill="url(#dgHull)"/>
<path d="M46 198 H420" stroke="rgba(0,0,0,.25)" stroke-width="2"/><path d="M52 224 Q230 236 408 220" stroke="rgba(0,0,0,.22)" stroke-width="2" fill="none"/>
<path d="M36 186 L420 180" stroke="url(#dgBrass)" stroke-width="4"/>
<g fill="#ffd27a" class="dg-windows"><circle cx="110" cy="210" r="6"/><circle cx="160" cy="212" r="6"/><circle cx="210" cy="213" r="6"/><circle cx="260" cy="213" r="6"/><circle cx="310" cy="212" r="6"/><circle cx="360" cy="209" r="6"/></g>
<path d="M190 176 V140 H262 V176 Z" fill="var(--dg-hull, #4a2c15)"/><path d="M200 148 H252 V164 H200 Z" fill="#ffd27a" opacity=".8"/>
<path d="M60 214 L18 232 L22 244 L70 236 Z" fill="var(--dg-hull, #4a2c15)"/>
<path d="M300 236 L340 284 L362 284 L344 236 Z M150 236 L118 284 L140 284 L176 236 Z" fill="var(--dg-hull, #4a2c15)" opacity=".9"/>
<g class="dg-prop" style="transform-origin:24px 205px"><ellipse cx="24" cy="205" rx="5" ry="40" fill="rgba(230,220,200,.3)"/><rect x="21" y="166" width="6" height="78" rx="3" fill="#3a2a18"/></g>
<circle cx="24" cy="205" r="7" fill="url(#dgBrass)"/>
<path d="M430 150 L452 140 L446 160 Z" fill="var(--dg-flag, #b3261e)"/>`
};
