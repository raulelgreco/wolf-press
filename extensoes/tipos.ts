/**
 * Tipos de página próprios deste site (só dados, sem desenho: o servidor também lê este arquivo).
 * O desenho de cada "tipo/modelo" vem em `modelos` do `extensoes/<nome>/index.tsx` (veja app/extensoes.ts).
 * Um tipo com o mesmo id de um do núcleo é ignorado. As atualizações do Wolf Press nunca trocam este arquivo.
 */
import type { TipoPagina } from "../app/tipos";

export const TIPOS_EXTRA: TipoPagina[] = [];
