import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Sobe o servidor do Node montado (build/node/servidor.mjs) numa pasta de dados vazia e faz pedidos reais.
const dados = mkdtempSync(join(tmpdir(), "wp-node-"));
let proc: ChildProcess;
const PORTA = 18000 + Math.floor(Math.random() * 1000);
const url = (p: string) => `http://127.0.0.1:${PORTA}${p}`;

beforeAll(async () => {
  if (!existsSync("build/client/index.html")) execFileSync("pnpm", ["build"], { stdio: "ignore" });
  execFileSync("pnpm", ["build:node"], { stdio: "ignore" });
  proc = spawn(process.execPath, ["build/node/servidor.mjs"], {
    env: { ...process.env, PORT: String(PORTA), WOLF_DADOS: dados, SITE_URL: "http://127.0.0.1" },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(url("/robots.txt")).then(() => true, () => false)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("servidor do Node não subiu");
}, 120_000);
afterAll(() => {
  proc?.kill();
  rmSync(dados, { recursive: true, force: true });
});

describe("servidor do Node", () => {
  it("site novo leva ao assistente; com o código do arquivo, cria o dono e o assistente some", async () => {
    const r0 = await fetch(url("/"), { redirect: "manual" });
    expect(r0.status).toBe(302);
    expect(r0.headers.get("location")).toBe(url("/instalar"));
    // Arquivos (imagem do lobo, ícone) continuam vindo: o assistente precisa deles.
    const img = await fetch(url("/wolf-press-192.webp"), { redirect: "manual" });
    expect(img.status).toBe(200);
    expect(img.headers.get("content-type")).toBe("image/webp");
    expect(await (await fetch(url("/api/instalar"))).json()).toMatchObject({ pendente: true, temCodigo: true });
    const codigo = readFileSync(join(dados, "CODIGO-DE-INSTALACAO.txt"), "utf8").trim();
    const instalar = (c: string) =>
      fetch(url("/api/instalar"), {
        method: "POST",
        headers: { "content-type": "application/json", origin: url("") },
        body: JSON.stringify({ codigo: c, nome: "Site Node", slogan: "", email: "dono@teste.dev", senha: "senha-do-dono-123", idiomas: [], tema: null }),
      });
    expect((await instalar("errado")).status).toBe(403);
    expect((await instalar(codigo)).status).toBe(201);
    expect((await instalar(codigo)).status).toBe(404);
    expect((await fetch(url("/"), { redirect: "manual" })).status).toBe(200);
    expect((await fetch(url("/instalar"))).status).toBe(404);
    const login = await fetch(url("/api/auth/login"), {
      method: "POST",
      headers: { "content-type": "application/json", origin: url("") },
      body: JSON.stringify({ email: "dono@teste.dev", password: "senha-do-dono-123" }),
    });
    expect(login.status).toBe(200);
  });
  it("cria o banco na pasta de dados e aplica as mudanças de banco", async () => {
    expect(existsSync(join(dados, "wolf-press.db"))).toBe(true);
    expect(statSync(join(dados, "segredos.json")).mode & 0o777).toBe(0o600);
  });
  it("página com SEO, idioma e nonce, como na Cloudflare", async () => {
    const r = await fetch(url("/"));
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toContain("<style data-aparencia>");
    expect(html).toMatch(/<script nonce="[^"]+"/);
    expect(r.headers.get("content-security-policy")).toContain("nonce-");
    expect(r.headers.get("x-frame-options")).toBe("DENY");
  });
  it("arquivo do build com cache longo; arquivo que falta dá 404", async () => {
    const html = await (await fetch(url("/"))).text();
    const css = /href="(\/assets\/[^"]+\.css)"/.exec(html)![1]!;
    const r = await fetch(url(css));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/css");
    expect(r.headers.get("cache-control")).toContain("immutable");
    expect((await fetch(url("/assets/nao-existe.js"))).status).toBe(404);
  });
  it("API responde e o login errado é recusado", async () => {
    expect(await (await fetch(url("/api/auth/me"))).json()).toEqual({ admin: false });
    const r = await fetch(url("/api/auth/login"), {
      method: "POST",
      headers: { "content-type": "application/json", origin: url("") },
      body: JSON.stringify({ email: "x@y.z", password: "errada" }),
    });
    expect(r.status).toBe(401);
  });
  it("cabeçalho de IP mandado pelo visitante é ignorado", async () => {
    // 6 tentativas com IPs inventados diferentes: o limite (5 em 15 min) tem que valer mesmo assim.
    let ultimo = 0;
    for (let i = 0; i < 6; i++)
      ultimo = (
        await fetch(url("/api/auth/login"), {
          method: "POST",
          headers: { "content-type": "application/json", origin: url(""), "cf-connecting-ip": `1.2.3.${i}` },
          body: JSON.stringify({ email: "x@y.z", password: "errada" }),
        })
      ).status;
    expect(ultimo).toBe(429);
  });
});
