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

describe("consulta de versão nova", () => {
  it("mostra a nova só se for mais nova e a assinatura conferir; erro claro se o GitHub não responder", async () => {
    const { consultarAtualizacao } = await import("../worker/versoes");
    const k = await chave();
    const v = await assinar(k.privada, DADOS); // 1.2.0
    const responde = (corpo: unknown, status = 200) => async () => new Response(JSON.stringify(corpo), { status });
    expect(await consultarAtualizacao(responde(v), [k.publica], "1.1.0")).toEqual({ instalada: "1.1.0", nova: DADOS });
    expect(await consultarAtualizacao(responde(v), [k.publica], "1.2.0")).toEqual({ instalada: "1.2.0", nova: null });
    expect(await consultarAtualizacao(responde(v), [k.publica], "2.0.0")).toEqual({ instalada: "2.0.0", nova: null });
    expect(await consultarAtualizacao(responde(v), [(await chave()).publica], "1.0.0")).toMatchObject({ nova: null, erro: expect.stringMatching(/assinatura/) });
    expect(await consultarAtualizacao(responde({}, 404), [k.publica], "1.0.0")).toMatchObject({ nova: null, erro: expect.stringMatching(/consultar/) });
  });
});

describe("rota de atualizações do painel", () => {
  it("exige login e mostra a versão instalada", async () => {
    const { SELF } = await import("cloudflare:test");
    const ORIGIN = "https://site.test";
    expect((await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes`)).status).toBe(401);
    const login = await SELF.fetch(`${ORIGIN}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "7.7.7.7" },
      body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }),
    });
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]!;
    const r = await (await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes`, { headers: { cookie } })).json();
    expect(r).toMatchObject({ instalada: "0.9.0", nova: null });
    expect(typeof (r as { erro?: string }).erro).toBe("string"); // sem chave publicada ainda / GitHub fora nos testes
    const aplicar = await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes/aplicar`, { method: "POST", headers: { cookie, origin: ORIGIN } });
    expect(aplicar.status).toBe(409);
  });
});

describe("atualização pela cópia no GitHub — rotas", () => {
  it("valida a cópia, mostra o modo e o histórico, e não volta sem atualização anterior", async () => {
    const { SELF } = await import("cloudflare:test");
    const ORIGIN = "https://site.test";
    const login = await SELF.fetch(`${ORIGIN}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "7.7.7.8" },
      body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }),
    });
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]!;
    const h = { cookie, origin: ORIGIN, "content-type": "application/json" };
    const ruim = await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes/github`, { method: "PUT", headers: h, body: JSON.stringify({ repo: "não é repo", chave: "x" }) });
    expect(ruim.status).toBe(400);
    const r = await (await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes`, { headers: { cookie } })).json<any>();
    expect(r).toMatchObject({ modo: "github", github: null, historico: [] });
    expect((await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes/voltar`, { method: "POST", headers: h })).status).toBe(409);
    expect(await (await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes/aviso`, { headers: { cookie } })).json()).toEqual({ nova: null });
    expect((await SELF.fetch(`${ORIGIN}/api/admin/atualizacoes/github`, { method: "DELETE", headers: h })).status).toBe(200);
  });
});
