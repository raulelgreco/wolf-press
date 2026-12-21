/**
 * Versões assinadas do Wolf Press. Cada versão publicada traz um versao.json no formato
 * { conteudo: "<JSON com versao, data, notas e pacotes>", assinatura: "<Ed25519 em base64>" }.
 * O painel só confia numa versão cuja assinatura confere com uma das CHAVES_PUBLICAS (lista: trocar de chave =
 * uma versão assinada pela antiga que acrescenta a nova). A chave privada fica só com o dono, fora do repositório.
 */
import { z } from "zod";

/** Chaves públicas (Ed25519, 32 bytes em base64) que assinam as versões. Preenchida por `pnpm chave-assinatura`. */
export const CHAVES_PUBLICAS: string[] = ["Npjz7vvYr9sqoOxla26rB99Id2Whn1o78TdRL/WukCQ="];

export type VersaoAssinada = { conteudo: string; assinatura: string };

const Pacote = z.object({ arquivo: z.string().regex(/^[a-z0-9.-]+\.zip$/), tamanho: z.number().int().positive(), sha256: z.string().regex(/^[0-9a-f]{64}$/) });
export const DadosVersao = z.object({
  versao: z.string().regex(/^\d+\.\d+\.\d+$/),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notas: z.string().max(20_000),
  // Cloudflare: lista { caminho: SHA de blob do git } para a atualização pela cópia no GitHub.
  pacotes: z.object({ node: Pacote.optional(), cloudflare: Pacote.extend({ arquivos: z.record(z.string().max(300), z.string().regex(/^[0-9a-f]{40}$/)).optional() }).optional() }),
});
export type DadosVersao = z.infer<typeof DadosVersao>;

const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Devolve os dados da versão se a assinatura conferir com alguma chave conhecida; senão, lança erro. */
export async function verificarVersao(v: VersaoAssinada, chaves: string[] = CHAVES_PUBLICAS): Promise<DadosVersao> {
  const texto = new TextEncoder().encode(v.conteudo);
  let ok = false;
  for (const c of chaves) {
    try {
      const pub = await crypto.subtle.importKey("raw", deB64(c), { name: "Ed25519" }, false, ["verify"]);
      if (await crypto.subtle.verify("Ed25519", pub, deB64(v.assinatura), texto)) ok = true;
    } catch {
      // chave ou assinatura em formato inválido: conta como não conferida
    }
    if (ok) break;
  }
  if (!ok) throw new Error("A assinatura da versão não confere");
  const r = DadosVersao.safeParse(JSON.parse(v.conteudo));
  if (!r.success) throw new Error("A versão tem formato inválido");
  return r.data;
}

/** >0 se a for mais nova que b, 0 se iguais, <0 se mais velha. */
export function compararVersoes(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** Onde fica o versao.json da última versão publicada (endereço de download: não usa a API do GitHub, que limita). */
export const ENDERECO_VERSAO = "https://github.com/raulelgreco/wolf-press/releases/latest/download/versao.json";

export type Consulta = { instalada: string; nova: DadosVersao | null; erro?: string };

/** Procura versão nova: só conta se a assinatura conferir e se for mais nova que a instalada. */
export async function consultarAtualizacao(
  buscar: () => Promise<Response>,
  chaves: string[],
  instalada: string,
): Promise<Consulta> {
  let v: VersaoAssinada;
  try {
    const r = await buscar();
    if (!r.ok) throw new Error(String(r.status));
    v = (await r.json()) as VersaoAssinada;
  } catch {
    return { instalada, nova: null, erro: "Não foi possível consultar as versões agora. Tente mais tarde." };
  }
  try {
    const d = await verificarVersao(v, chaves);
    return { instalada, nova: compararVersoes(d.versao, instalada) > 0 ? d : null };
  } catch (e) {
    return { instalada, nova: null, erro: (e as Error).message };
  }
}
