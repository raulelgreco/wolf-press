/**
 * Ponto de encaixe das peças próprias de um site (extensões). Cada pasta `extensoes/<nome>/` na raiz do
 * repositório exporta em `index.tsx` o que traz; o núcleo nunca depende delas e funciona sem nenhuma.
 * A atualização do Wolf Press troca o núcleo e preserva a pasta `extensoes/`.
 */
import type { ComponentType, ReactNode } from "react";
import type { Dict, Lang } from "./i18n";

export type Extensao = {
  /** Emblema embutido (opção "lobo" em Aparência). */
  Lobo?: ComponentType<{ size?: number; emblema?: boolean; vivo?: boolean; className?: string }>;
  /** Mascote embutido. */
  LoboInteiro?: ComponentType<{ size?: number; pose?: "sentado" | "acena" | "compasso"; className?: string }>;
  /** Arte do cartão em destaque do Sobre (trecho entre [[lobo]] e [[/lobo]]); recebe o mascote já pronto. */
  ArteCartaoSobre?: ComponentType<{ mascote: ReactNode }>;
  /** Textos do site que trocam os do núcleo, por idioma. */
  textos?: Partial<Record<Lang, Partial<Dict>>>;
};

const modulos = import.meta.glob<{ default: Extensao }>("../extensoes/*/index.tsx", { eager: true });
export const EXTENSOES: Extensao[] = Object.values(modulos).map((m) => m.default);
/** As peças de todas as extensões juntas (a última pasta, em ordem alfabética, vence). */
export const EXT: Extensao = Object.assign({}, ...EXTENSOES);
