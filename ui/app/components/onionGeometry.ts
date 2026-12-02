/**
 * Geometria da cebola — viewBox 48 (specs/ui-redesign-v2.md §9.2 e §10.4).
 * As 5 cascas compartilham a ponta (24,6) e a base (y 38,5) e diferem só na
 * escala x em torno de x=24. O ícone, a marca, o loader e o mapa da tela
 * usam estas mesmas fronteiras: o ícone é o mapa em miniatura.
 */

/** Fronteiras de largura IGUAL (escalas 1 · .8 · .6 · .4 · .2) — mapa e loader. */
export const SHELLS = [
  'M24 6C24.5 9.75 26.7 12.6 30 13.5C36.9 15.32 41.5 20 41.5 26.5C41.5 33.94 34.5 38.5 24 38.5C13.5 38.5 6.5 33.94 6.5 26.5C6.5 20 11.1 15.32 18 13.5C21.3 12.6 23.5 9.75 24 6Z',
  'M24 6C24.4 9.75 26.16 12.6 28.8 13.5C34.32 15.32 38 20 38 26.5C38 33.94 32.4 38.5 24 38.5C15.6 38.5 10 33.94 10 26.5C10 20 13.68 15.32 19.2 13.5C21.84 12.6 23.6 9.75 24 6Z',
  'M24 6C24.3 9.75 25.62 12.6 27.6 13.5C31.74 15.32 34.5 20 34.5 26.5C34.5 33.94 30.3 38.5 24 38.5C17.7 38.5 13.5 33.94 13.5 26.5C13.5 20 16.26 15.32 20.4 13.5C22.38 12.6 23.7 9.75 24 6Z',
  'M24 6C24.2 9.75 25.08 12.6 26.4 13.5C29.16 15.32 31 20 31 26.5C31 33.94 28.2 38.5 24 38.5C19.8 38.5 17 33.94 17 26.5C17 20 18.84 15.32 21.6 13.5C22.92 12.6 23.8 9.75 24 6Z',
  'M24 6C24.1 9.75 24.54 12.6 25.2 13.5C26.58 15.32 27.5 20 27.5 26.5C27.5 33.94 26.1 38.5 24 38.5C21.9 38.5 20.5 33.94 20.5 26.5C20.5 20 21.42 15.32 22.8 13.5C23.46 12.6 23.9 9.75 24 6Z',
] as const;

/** Região da camada i (0 = externa … 4 = miolo): casca i menos casca i+1 (even-odd). */
export const LAYER_REGIONS = SHELLS.map((s, i) => (i < SHELLS.length - 1 ? s + SHELLS[i + 1] : s));

/** Centro do rótulo de cada camada no viewBox 48 (no crescente direito). */
export const LABEL_CENTERS: Array<[number, number]> = [
  [39.75, 26.5],
  [36.25, 26.5],
  [32.75, 26.5],
  [29.25, 26.5],
  [24, 26.5],
];

/** Marca: as mesmas fronteiras do app icon (escalas 1 · .78 · .6 · .38 · .2). */
export const MARK_PATH =
  SHELLS[0] +
  'M24 6C24.39 9.75 26.11 12.6 28.68 13.5C34.06 15.32 37.65 20 37.65 26.5C37.65 33.94 32.19 38.5 24 38.5C15.81 38.5 10.35 33.94 10.35 26.5C10.35 20 13.94 15.32 19.32 13.5C21.89 12.6 23.61 9.75 24 6Z' +
  SHELLS[2] +
  'M24 6C24.19 9.75 25.03 12.6 26.28 13.5C28.9 15.32 30.65 20 30.65 26.5C30.65 33.94 27.99 38.5 24 38.5C20.01 38.5 17.35 33.94 17.35 26.5C17.35 20 19.1 15.32 21.72 13.5C22.97 12.6 23.81 9.75 24 6Z' +
  SHELLS[4];

export const ROOTS_PATH = 'M24 38.9L24 42.3M20.4 38.7L18.8 41.8M27.6 38.7L29.2 41.8';
