import { describe, expect, it } from "vitest";
import { compararVersoes, verificarVersao, type VersaoAssinada } from "../worker/versoes";

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));

async function chave() {
  const par = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  return { privada: par.privateKey, publica: b64(await crypto.subtle.exportKey("raw", par.publicKey)) };
}
async function assinar(privada: CryptoKey, dados: object): Promise<VersaoAssinada> {
  const conteudo = JSON.stringify(dados);
  return { conteudo, assinatura: b64(await crypto.subtle.sign("Ed25519", privada, new TextEncoder().encode(conteudo))) };
}
const DADOS = {
  versao: "1.2.0",
  data: "2026-12-21",
  notas: "Correções",
  pacotes: { node: { arquivo: "wolf-press-1.2.0-node.zip", tamanho: 10, sha256: "a".repeat(64) } },
};

describe("versões assinadas", () => {
  it("aceita versão assinada por uma das chaves conhecidas", async () => {
    const k = await chave();
    const outra = await chave();
    const v = await assinar(k.privada, DADOS);
    expect(await verificarVersao(v, [outra.publica, k.publica])).toEqual(DADOS);
  });
  it("recusa conteúdo mexido, chave desconhecida e assinatura quebrada", async () => {
    const k = await chave();
    const v = await assinar(k.privada, DADOS);
    await expect(verificarVersao({ ...v, conteudo: v.conteudo.replace("1.2.0", "9.9.9") }, [k.publica])).rejects.toThrow(/assinatura/);
    await expect(verificarVersao(v, [(await chave()).publica])).rejects.toThrow(/assinatura/);
    await expect(verificarVersao({ ...v, assinatura: "xx" }, [k.publica])).rejects.toThrow(/assinatura/);
  });
  it("recusa versão assinada com formato errado", async () => {
    const k = await chave();
    await expect(verificarVersao(await assinar(k.privada, { versao: "1.2" }), [k.publica])).rejects.toThrow(/formato/);
  });
  it("compara números de versão", () => {
    expect(compararVersoes("1.10.0", "1.9.9")).toBeGreaterThan(0);
    expect(compararVersoes("1.2.0", "1.2.0")).toBe(0);
    expect(compararVersoes("0.9.0", "1.0.0")).toBeLessThan(0);
  });
});
