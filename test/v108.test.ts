import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, { ...init, headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "7.7.7.7", ...init.headers } });
const entrar = (headers: Record<string, string> = {}) =>
  api("/auth/login", { method: "POST", headers, body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }) });
const cookie = (r: Response, nome: string) => r.headers.getSetCookie().find((c) => c.startsWith(`${nome}=`))?.split(";")[0] ?? "";

describe("1.0.8", () => {
  it("feed RSS com as matérias publicadas; /feed antigo leva até ele", async () => {
    const r = await SELF.fetch(`${ORIGIN}/feed.xml`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("xml");
    const x = await r.text();
    expect(x).toContain("<rss");
    expect(x).toContain("<channel>");
    const v = await SELF.fetch(`${ORIGIN}/feed`, { redirect: "manual" });
    expect(v.status).toBe(301);
    expect(v.headers.get("location")).toContain("/feed.xml");
  });

  it("arquivo de chave do IndexNow responde só a chave certa", async () => {
    const { chaveIndexNow } = await import("../worker/indexnow");
    const k = await chaveIndexNow(env.DB);
    expect(k).toMatch(/^[a-f0-9]{32}$/);
    expect(await chaveIndexNow(env.DB)).toBe(k);
    const r = await SELF.fetch(`${ORIGIN}/${k}.txt`);
    expect(await r.text()).toBe(k);
    expect((await SELF.fetch(`${ORIGIN}/${"0".repeat(32)}.txt`)).status).toBe(404);
  });

  it("aparelho novo recebe marca; com a marca não é novo", async () => {
    const r = await entrar();
    const marca = cookie(r, "__Host-wp_aparelho");
    expect(marca).toMatch(/^__Host-wp_aparelho=[A-Za-z0-9_-]{20,}$/);
    const r2 = await entrar({ cookie: marca });
    expect(cookie(r2, "__Host-wp_aparelho")).toBe("");
  });

  it("sair de todos os aparelhos derruba as outras sessões", async () => {
    const a = cookie(await entrar(), "__Host-rs_session");
    const b = cookie(await entrar(), "__Host-rs_session");
    expect((await api("/admin/posts", { headers: { cookie: a } })).status).toBe(200);
    expect((await api("/auth/logout-all", { method: "POST", headers: { cookie: b } })).status).toBe(200);
    expect((await api("/admin/posts", { headers: { cookie: a } })).status).toBe(401);
    expect((await api("/admin/posts", { headers: { cookie: b } })).status).toBe(401);
  });
});
