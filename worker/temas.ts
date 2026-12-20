/**
 * Temas de aparência do Wolf Press: um .zip com tema.json e, opcionais, previa.* e fundo.* (imagens).
 * Só dados validados: nada de código ou CSS vindo de tema. Fontes do Google vão pelo nome da família.
 */
import { strToU8, unzipSync, zipSync, type UnzipFileFilter } from "fflate";
import { z } from "zod";
import { FONTES } from "../app/fontes";
import { Aparencia, type Config } from "./config";
import { catalogo, ErroFonte, fontesInstaladas, instalarFonte } from "./fontes";
import { detectImage, MAX_IMAGE_BYTES, type ImageMime } from "./image";

export const MAX_ZIP = 5 * 1024 * 1024;
const MAX_ABERTO = 10 * 1024 * 1024;
const MAX_ENTRADAS = 5000;

// Chave de fonte empacotada ("georgia") ou nome de família do Google ("Playfair Display").
const fonte = z.string().regex(/^[\p{L}\p{N} -]{1,80}$/u, "Nome de fonte inválido");
export const TemaJson = z.strictObject({
  formato: z.literal(1),
  nome: z.string().trim().min(1, "Dê um nome ao tema").max(80),
  autor: z.string().trim().max(80).default(""),
  versao: z.string().trim().max(20).default(""),
  descricao: z.string().trim().max(300).default(""),
  cores: Aparencia.shape.cores,
  fontes: z.strictObject({ titulos: fonte, texto: fonte, marca: fonte }),
  fundo: z.strictObject({ modo: z.enum(["cobrir", "repetir"]) }).optional(),
});
export type TemaJson = z.infer<typeof TemaJson>;

export class ErroTema extends Error {}

/**
 * Abre só as entradas que `quer` aceita, conferindo nomes e tamanho declarado antes de descompactar
 * (e o tamanho real depois). `todas` recebe o nome de cada entrada, para quem precisa recusar sobras.
 */
export function abrirZip(bytes: Uint8Array, quer: (nome: string) => boolean, todas?: (nome: string) => void): Record<string, Uint8Array> {
  let total = 0;
  let n = 0;
  const filtro: UnzipFileFilter = (f) => {
    if (++n > MAX_ENTRADAS) throw new ErroTema("O zip tem arquivos demais");
    todas?.(f.name);
    if (!quer(f.name)) return false;
    if (f.name.startsWith("/") || f.name.split("/").includes("..") || f.name.includes("\\")) throw new ErroTema(`Caminho inválido no zip: ${f.name}`);
    // Sem compressão o fflate copia `size` bytes: o tamanho declarado tem de bater (zip forjado estoura a memória).
    if (f.compression === 0 && f.size !== f.originalSize) throw new ErroTema("Arquivo zip inválido");
    total += Math.max(f.size, f.originalSize);
    if (total > MAX_ABERTO) throw new ErroTema("O zip aberto fica grande demais (máximo 10 MB)");
    return true;
  };
  let out: Record<string, Uint8Array>;
  try {
    out = unzipSync(bytes, { filter: filtro });
  } catch (e) {
    if (e instanceof ErroTema) throw e;
    throw new ErroTema("Arquivo zip inválido");
  }
  if (Object.values(out).reduce((s, b) => s + b.length, 0) > MAX_ABERTO) throw new ErroTema("O zip aberto fica grande demais (máximo 10 MB)");
  return out;
}

const IMG = /^(previa|fundo)\.(jpe?g|png|webp|avif)$/;
const imagem = (b: Uint8Array | undefined, nome: string) => {
  if (!b) return undefined;
  if (b.length > MAX_IMAGE_BYTES || !detectImage(b)) throw new ErroTema(`${nome} precisa ser uma imagem JPG, PNG, WebP ou AVIF de até 5 MB`);
  return b;
};

/** Valida o tema.json; erro com o caminho do campo (ex.: "cores.lima: Use uma cor no formato #rrggbb"). */
export function validarTema(dado: unknown): TemaJson {
  const r = TemaJson.safeParse(dado);
  if (r.success) return r.data;
  const p = r.error.issues[0]!;
  throw new ErroTema(`tema.json: ${p.path.join(".") || "conteúdo"}: ${p.message}`);
}

export function lerZipTema(bytes: Uint8Array): { tema: TemaJson; previa?: Uint8Array; fundo?: Uint8Array } | { erro: string } {
  try {
    const arquivos = abrirZip(
      bytes,
      (n) => n === "tema.json" || IMG.test(n),
      (n) => {
        if (n !== "tema.json" && !IMG.test(n)) throw new ErroTema(`Arquivo não permitido no tema: ${n}`);
      },
    );
    const json = arquivos["tema.json"];
    if (!json) throw new ErroTema("Falta o tema.json");
    let dado: unknown;
    try {
      dado = JSON.parse(new TextDecoder().decode(json));
    } catch {
      throw new ErroTema("tema.json não é um JSON válido");
    }
    const achar = (base: string) => Object.entries(arquivos).find(([n]) => n.startsWith(`${base}.`))?.[1];
    return { tema: validarTema(dado), previa: imagem(achar("previa"), "previa"), fundo: imagem(achar("fundo"), "fundo") };
  } catch (e) {
    if (e instanceof ErroTema) return { erro: e.message };
    throw e;
  }
}

const EXT: Record<ImageMime, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

export function zipDoTema(tema: TemaJson, previa?: Uint8Array, fundo?: Uint8Array): Uint8Array {
  const arquivos: Record<string, Uint8Array> = { "tema.json": strToU8(JSON.stringify(tema, null, 2)) };
  if (previa) arquivos[`previa.${EXT[detectImage(previa)!]}`] = previa;
  if (fundo) arquivos[`fundo.${EXT[detectImage(fundo)!]}`] = fundo;
  return zipSync(arquivos);
}

const GRUPOS = ["titulos", "texto", "marca"] as const;

/** Família do Google → "g:<id>" (instalando o que falta); chave empacotada do grupo fica como está. */
export async function resolverFontes(env: Env, f: TemaJson["fontes"]): Promise<Config["aparencia"]["fontes"]> {
  let cat: Awaited<ReturnType<typeof catalogo>> | null = null;
  const out = {} as Record<(typeof GRUPOS)[number], string>;
  for (const g of GRUPOS) {
    if (Object.hasOwn(FONTES[g], f[g])) {
      out[g] = f[g];
      continue;
    }
    try {
      cat ??= await catalogo();
    } catch {
      throw new ErroFonte(502, "O catálogo de fontes não respondeu. Tente de novo em alguns minutos.");
    }
    const item = cat.find((x) => x.familia.toLowerCase() === f[g].toLowerCase());
    if (!item) throw new ErroTema(`A fonte ${f[g]} não existe no Google Fonts`);
    out[g] = `g:${item.id}`;
  }
  const inst = new Set((await fontesInstaladas(env.DB)).map((x) => x.id));
  for (const id of new Set(Object.values(out).filter((v) => v.startsWith("g:")).map((v) => v.slice(2)))) if (!inst.has(id)) await instalarFonte(env, id);
  return out as Config["aparencia"]["fontes"];
}

/** Fontes da aparência no formato do tema: "g:<id>" vira o nome da família. */
export async function fontesParaTema(db: D1Database, f: Config["aparencia"]["fontes"]): Promise<TemaJson["fontes"]> {
  const inst = await fontesInstaladas(db);
  const reserva = { titulos: "sistema", texto: "sistema", marca: "bricolage" };
  const um = (g: (typeof GRUPOS)[number]) => (f[g].startsWith("g:") ? (inst.find((x) => x.id === f[g].slice(2))?.familia ?? reserva[g]) : f[g]);
  return { titulos: um("titulos"), texto: um("texto"), marca: um("marca") };
}

