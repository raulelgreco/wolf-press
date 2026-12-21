/**
 * Ponto de encaixe das peças próprias de um site (extensões). Cada pasta `extensoes/<nome>/` na raiz do
 * repositório exporta em `index.tsx` o que traz; o núcleo nunca depende delas e funciona sem nenhuma.
 * A atualização do Wolf Press troca o núcleo e preserva a pasta `extensoes/`.
 */
import type { ComponentType, ReactNode } from "react";
import type { Item, Pagina, PropsModelo } from "./api";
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
  /** Desenhos de página por "tipo/modelo" (os tipos próprios ficam em extensoes/tipos.ts); podem trocar os do núcleo. */
  modelos?: Record<string, ComponentType<PropsModelo>>;
  /** Página própria de um item, por tipo de página (ex.: a página de cada obra). */
  paginaDoItem?: Record<string, ComponentType<{ pagina: Pagina; it: Item; outros: Item[] }>>;
  /** Página inicial própria, no lugar das matérias; `carregarInicio` busca os dados antes de mostrar. */
  Inicio?: ComponentType<{ dados: unknown }>;
  carregarInicio?: (lang: Lang) => Promise<unknown>;
};

const modulos = import.meta.glob<{ default: Extensao }>("../extensoes/*/index.tsx", { eager: true });
export const EXTENSOES: Extensao[] = Object.values(modulos).map((m) => m.default);
/** As peças de todas as extensões juntas (a última pasta, em ordem alfabética, vence). */
export const EXT: Extensao = Object.assign({}, ...EXTENSOES);
