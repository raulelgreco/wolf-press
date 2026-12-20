/**
 * Fontes do Google pelo catálogo do Fontsource (só type=google, licenças livres), copiadas para o R2 e servidas
 * pelo próprio site. Nenhum endereço vem do pedido: o id é conferido no catálogo e os arquivos só vêm do jsDelivr.
 */
import type { ArquivoFonte, FonteInstalada } from "../app/fontes";

const API = "https://api.fontsource.org/v1/fonts";
const SUBSETS = ["latin", "latin-ext"] as const;
const VARIANTES = [
  [400, "normal"],
  [600, "normal"],
  [700, "normal"],
  [400, "italic"],
] as const;
const MAX_ARQUIVO = 500 * 1024;
const CDN = /^https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/[a-z0-9-]+@[0-9.]+\/([a-z0-9-]+\.woff2)$/;

export type ItemCatalogo = { id: string; familia: string; categoria: string };
export type FonteMeta = {
  id: string;
  family: string;
  category: string;
  subsets: string[];
  variants: Record<string, Record<string, Record<string, { url: { woff2?: string } }>>>;
};

/** Arquivos a baixar: latin e latin-ext, 400/600/700 normais e 400 itálico, os que existirem e vierem do jsDelivr. */
export function arquivosDaFonte(meta: FonteMeta): (ArquivoFonte & { url: string })[] {
  const out: (ArquivoFonte & { url: string })[] = [];
  for (const subset of SUBSETS)
    for (const [peso, estilo] of VARIANTES) {
      const url = meta.variants?.[String(peso)]?.[estilo]?.[subset]?.url?.woff2;
      if (typeof url !== "string" || !CDN.test(url)) continue;
      out.push({ arquivo: `${subset}-${peso}-${estilo}.woff2`, subset, peso, estilo, url });
    }
  return out;
}

export const ehWoff2 = (b: Uint8Array) => b.length >= 4 && b[0] === 0x77 && b[1] === 0x4f && b[2] === 0x46 && b[3] === 0x32;

// Família vai para dentro de aspas no CSS: só letras, números, espaço e hífen.
const familiaSegura = (f: unknown): f is string => typeof f === "string" && /^[\p{L}\p{N} -]{1,80}$/u.test(f);

/** Catálogo enxuto (id, família, categoria), guardado 1 dia no cache do Worker. */
export async function catalogo(): Promise<ItemCatalogo[]> {
  const chave = new Request("https://cache.wolf-press/fontes/catalogo-v1");
  const cache = await caches.open("wolf-press");
  const salvo = await cache.match(chave);
  if (salvo) return salvo.json();
  const r = await fetch(`${API}?type=google`);
  if (!r.ok) throw new Error("catálogo fora do ar");
  const bruto = (await r.json()) as { id?: unknown; family?: unknown; category?: unknown; type?: unknown }[];
  const lista = bruto
    .filter((f) => f.type === "google" && typeof f.id === "string" && /^[a-z0-9-]{1,80}$/.test(f.id) && familiaSegura(f.family))
    .map((f) => ({ id: f.id as string, familia: f.family as string, categoria: typeof f.category === "string" ? f.category : "sans-serif" }));
  await cache.put(chave, new Response(JSON.stringify(lista), { headers: { "content-type": "application/json", "cache-control": "max-age=86400" } }));
  return lista;
}

export class ErroFonte extends Error {
  constructor(
    readonly status: 404 | 502,
    msg: string,
  ) {
    super(msg);
  }
}

/** Baixa e grava uma fonte do catálogo. Tudo ou nada: se um arquivo falha, os já gravados são apagados. */
export async function instalarFonte(env: Env, id: string): Promise<FonteInstalada> {
  let lista: ItemCatalogo[];
  try {
    lista = await catalogo();
  } catch {
    throw new ErroFonte(502, "O catálogo de fontes não respondeu. Tente de novo em alguns minutos.");
  }
  const item = lista.find((f) => f.id === id);
  if (!item) throw new ErroFonte(404, "Fonte não encontrada no catálogo");
  let arquivos: ReturnType<typeof arquivosDaFonte>;
  try {
    const r = await fetch(`${API}/${id}`);
    if (!r.ok) throw new Error(String(r.status));
    arquivos = arquivosDaFonte((await r.json()) as FonteMeta);
  } catch {
    throw new ErroFonte(502, "O catálogo de fontes não respondeu. Tente de novo em alguns minutos.");
  }
  if (!arquivos.length) throw new ErroFonte(502, "Esta fonte não tem arquivos para o alfabeto latino");
  const gravados: string[] = [];
  try {
    for (const a of arquivos) {
      const res = await fetch(a.url);
      const b = new Uint8Array(await res.arrayBuffer());
      if (!res.ok || b.length > MAX_ARQUIVO || !ehWoff2(b)) throw new Error(a.arquivo);
      const chave = `fontes/${id}/${a.arquivo}`;
      await env.MEDIA.put(chave, b, { httpMetadata: { contentType: "font/woff2" } });
      gravados.push(chave);
    }
  } catch {
    await Promise.all(gravados.map((k) => env.MEDIA.delete(k)));
    throw new ErroFonte(502, "Não foi possível baixar os arquivos da fonte");
  }
  const fonte: FonteInstalada = { id, familia: item.familia, categoria: item.categoria, arquivos: arquivos.map(({ url: _, ...a }) => a) };
  await env.DB.prepare("INSERT OR REPLACE INTO fontes (id, familia, categoria, arquivos, criado) VALUES (?, ?, ?, ?, ?)")
    .bind(id, fonte.familia, fonte.categoria, JSON.stringify(fonte.arquivos), new Date().toISOString())
    .run();
  return fonte;
}

/** Amostra (latin 400 normal) para a busca do painel: passa pelo servidor, o navegador nunca fala com o Google. */
export async function amostraDaFonte(id: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const item = (await catalogo()).find((f) => f.id === id);
  if (!item) return null;
  const r = await fetch(`${API}/${id}`);
  if (!r.ok) throw new Error("catálogo fora do ar");
  const a = arquivosDaFonte((await r.json()) as FonteMeta)[0];
  if (!a) return null;
  const res = await fetch(a.url);
  const b = new Uint8Array(await res.arrayBuffer());
  if (!res.ok || b.length > MAX_ARQUIVO || !ehWoff2(b)) throw new Error("arquivo inválido");
  return b;
}

type Linha = { id: string; familia: string; categoria: string; arquivos: string };
const daLinha = (r: Linha): FonteInstalada => ({ id: r.id, familia: r.familia, categoria: r.categoria, arquivos: JSON.parse(r.arquivos) as ArquivoFonte[] });

export async function fontesInstaladas(db: D1Database): Promise<FonteInstalada[]> {
  const { results } = await db.prepare("SELECT id, familia, categoria, arquivos FROM fontes ORDER BY familia").all<Linha>();
  return results.map(daLinha);
}

/** Só as fontes do Google que uma aparência usa (para o <head> não levar @font-face à toa). */
export async function fontesDe(db: D1Database, fontes: Record<string, string>): Promise<FonteInstalada[]> {
  const ids = [...new Set(Object.values(fontes).filter((v) => v.startsWith("g:")).map((v) => v.slice(2)))];
  if (!ids.length) return [];
  const { results } = await db
    .prepare(`SELECT id, familia, categoria, arquivos FROM fontes WHERE id IN (${ids.map(() => "?").join(",")})`)
    .bind(...ids)
    .all<Linha>();
  return results.map(daLinha);
}
