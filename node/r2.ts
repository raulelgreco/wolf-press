/**
 * Arquivos da tomada Node: imita a parte do R2 que o servidor usa (get com trecho, put, delete) numa pasta.
 * O tipo do arquivo fica num arquivo vizinho "<chave>.tipo".
 */
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

type Trecho = { range?: { offset: number; length: number } };
type Meta = { httpMetadata?: { contentType?: string } };

export class PastaDeArquivos {
  private readonly raiz: string;
  constructor(pasta: string) {
    this.raiz = resolve(pasta);
  }
  /** Caminho dentro da pasta; recusa chave que tenta sair dela. */
  private caminho(chave: string) {
    const p = resolve(this.raiz, chave);
    if (!p.startsWith(this.raiz + sep) || chave.endsWith(".tipo")) throw new Error(`Chave de arquivo inválida: ${chave}`);
    return p;
  }
  async put(chave: string, dados: Uint8Array | ArrayBuffer, meta: Meta = {}) {
    const p = this.caminho(chave);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, dados instanceof Uint8Array ? dados : new Uint8Array(dados));
    await writeFile(`${p}.tipo`, meta.httpMetadata?.contentType ?? "application/octet-stream");
  }
  async get(chave: string, op: Trecho = {}) {
    const p = this.caminho(chave);
    if (!(await stat(p).catch(() => null))?.isFile()) return null;
    const tudo = await readFile(p);
    const r = op.range;
    const bytes = new Uint8Array(r ? tudo.subarray(r.offset, r.offset + r.length) : tudo);
    const contentType = await readFile(`${p}.tipo`, "utf8").catch(() => "application/octet-stream");
    return {
      size: tudo.byteLength,
      httpMetadata: { contentType },
      get body() {
        return new Response(bytes).body!;
      },
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    };
  }
  async delete(chaves: string | string[]) {
    for (const chave of Array.isArray(chaves) ? chaves : [chaves]) {
      const p = this.caminho(chave);
      await rm(p, { force: true });
      await rm(`${p}.tipo`, { force: true });
    }
  }
}
