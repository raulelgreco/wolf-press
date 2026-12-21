import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { atualizarPeloGitHub, blobSha, type ApiGitHub } from "../worker/github";

const t = (s: string) => new TextEncoder().encode(s);
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");

async function montar() {
  const par = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publica = b64(await crypto.subtle.exportKey("raw", par.publicKey));
  const versao = async (v: string, arqs: Record<string, Uint8Array>) => {
    const zip = zipSync(arqs);
    const arquivos = Object.fromEntries(await Promise.all(Object.entries(arqs).map(async ([c, b]) => [c, await blobSha(b)])));
    const conteudo = JSON.stringify({ versao: v, data: "2026-12-21", notas: "-", pacotes: { cloudflare: { arquivo: `wolf-press-${v}-cloudflare.zip`, tamanho: zip.byteLength, sha256: await hex(zip), arquivos } } });
    const assinatura = b64(await crypto.subtle.sign("Ed25519", par.privateKey, t(conteudo)));
    return { zip, json: JSON.stringify({ conteudo, assinatura }) };
  };
  const v1 = await versao("1.0.0", { "a.ts": t("a1"), "velho.ts": t("v"), "b.ts": t("b1") });
  const v2 = await versao("1.1.0", { "a.ts": t("a2"), "b.ts": t("b2"), "novo.ts": t("n") });
  const pedidos: string[] = [];
  const baixar = async (url: string) => {
    pedidos.push(url);
    const m: Record<string, Uint8Array | string> = {
      "https://github.com/raulelgreco/wolf-press/releases/latest/download/versao.json": v2.json,
      "https://github.com/raulelgreco/wolf-press/releases/download/v1.0.0/versao.json": v1.json,
      "https://github.com/raulelgreco/wolf-press/releases/download/v1.1.0/wolf-press-1.1.0-cloudflare.zip": v2.zip,
    };
    return m[url] ? new Response(m[url] as BodyInit) : new Response("não", { status: 404 });
  };
  const gravado: { tree?: any } = {};
  const repo = new Map([["a.ts", await blobSha(t("a1"))], ["b.ts", await blobSha(t("b-do-site"))], ["velho.ts", await blobSha(t("v"))], ["wrangler.jsonc", "w"]]);
  const gh: ApiGitHub = async (metodo, caminho, corpo: any) => {
    if (caminho.endsWith("/git/ref/heads/main")) return { object: { sha: "c0" } };
    if (caminho.includes("/git/commits/")) return { tree: { sha: "t0" } };
    if (metodo === "GET" && caminho.includes("/git/trees/")) return { tree: [...repo].map(([path, sha]) => ({ path, sha, type: "blob" })) };
    if (caminho.endsWith("/git/trees")) return (gravado.tree = corpo), { sha: "t1" };
    if (caminho.endsWith("/git/commits")) return { sha: "c1" };
    if (metodo === "PATCH") return {};
    throw new Error(caminho);
  };
  return { publica, baixar, gh, gravado, pedidos };
}

describe("atualizar pela cópia no GitHub", () => {
  it("confere assinaturas, grava só o que mudou e informa o que ficou por ser personalizado", async () => {
    const m = await montar();
    const r = await atualizarPeloGitHub({ gh: m.gh, repo: "dono/site", baixar: m.baixar, chaves: [m.publica], instalada: "1.0.0" });
    expect(r).toEqual({ versao: "1.1.0", anterior: "c0", novo: "c1", mantidos: ["b.ts"] });
    expect(m.gravado.tree.tree).toEqual([
      { path: "a.ts", mode: "100644", type: "blob", content: "a2" },
      { path: "novo.ts", mode: "100644", type: "blob", content: "n" },
      { path: "velho.ts", mode: "100644", type: "blob", sha: null },
    ]);
  });

  it("recusa versão com assinatura de chave desconhecida", async () => {
    const m = await montar();
    const outra = b64(await crypto.subtle.exportKey("raw", ((await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair).publicKey));
    await expect(atualizarPeloGitHub({ gh: m.gh, repo: "dono/site", baixar: m.baixar, chaves: [outra], instalada: "1.0.0" })).rejects.toThrow(/assinatura/);
  });

  it("recusa pacote adulterado (SHA-256 diferente) antes de gravar", async () => {
    const m = await montar();
    const baixar = async (u: string) => (u.endsWith(".zip") ? new Response(zipSync({ "a.ts": t("malicioso") }) as BodyInit) : m.baixar(u));
    await expect(atualizarPeloGitHub({ gh: m.gh, repo: "dono/site", baixar, chaves: [m.publica], instalada: "1.0.0" })).rejects.toThrow(/confere/);
    expect(m.gravado.tree).toBeUndefined();
  });

  it("sem a lista da versão instalada (primeira vez), não apaga nada", async () => {
    const m = await montar();
    const baixar = async (u: string) => (u.includes("v1.0.0") ? new Response("", { status: 404 }) : m.baixar(u));
    const r = await atualizarPeloGitHub({ gh: m.gh, repo: "dono/site", baixar, chaves: [m.publica], instalada: "1.0.0" });
    expect(m.gravado.tree.tree.map((e: any) => e.path)).toEqual(["a.ts", "b.ts", "novo.ts"]);
    expect(r.mantidos).toEqual([]);
  });
});
