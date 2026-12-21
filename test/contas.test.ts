// Contas de autor (módulo de chamadas): entrar por link no e-mail ou pelo Google, sessão própria, separada do painel.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { pedirLink, urlDoGoogle } from "../worker/contas";

const ORIGIN = "https://site.test";
let ipN = 10;
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    redirect: "manual",
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": `7.7.7.${ipN++}`, ...init.headers },
  });
const cookieDe = (r: Response, nome: string) =>
  (r.headers.getSetCookie?.() ?? [r.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0] ?? "").find((c) => c.startsWith(`${nome}=`)) ?? "";
const CONTA = "__Host-wp_conta";
const ligar = (ativo: boolean) => env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', ?, ?)").bind(JSON.stringify({ ativo }), new Date().toISOString()).run();

describe("contas de autor", () => {
  it("desligadas (padrão): pedir link e entrar dão 404", async () => {
    await env.DB.prepare("DELETE FROM config WHERE key = 'contas'").run();
    expect((await api("/conta/link", { method: "POST", body: JSON.stringify({ email: "a@b.com" }) })).status).toBe(404);
    expect((await api("/conta/estado")).status).toBe(200);
    expect(await (await api("/conta/estado")).json()).toMatchObject({ ativo: false, conta: null });
  });

  it("link no e-mail: vale uma vez, por 15 minutos; o banco guarda só o resumo", async () => {
    await ligar(true);
    const r = await api("/conta/link", { method: "POST", body: JSON.stringify({ email: "  Autora@Exemplo.com ", destino: "/chamadas/x" }) });
    expect(r.status).toBe(200);
    const linha = await env.DB.prepare("SELECT token_hash, email, destino, expires_at FROM contas_links WHERE email = 'autora@exemplo.com'").first<Record<string, string>>();
    expect(linha?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(linha?.destino).toBe("/chamadas/x");
    const minutos = (Date.parse(linha?.expires_at ?? "") - Date.now()) / 60_000;
    expect(minutos).toBeGreaterThan(14);
    expect(minutos).toBeLessThanOrEqual(15);

    const token = await pedirLink(env.DB, "autora@exemplo.com", "/chamadas/x");
    const e = await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token }) });
    expect(e.status).toBe(200);
    expect(await e.json()).toMatchObject({ ok: true, destino: "/chamadas/x" });
    const cookie = cookieDe(e, CONTA);
    expect(cookie).not.toBe(`${CONTA}=`);
    const est = await (await api("/conta/estado", { headers: { cookie } })).json<{ conta: { email: string } }>();
    expect(est.conta.email).toBe("autora@exemplo.com");
    // Segunda vez com o mesmo link: não entra.
    expect((await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token }) })).status).toBe(400);
  });

  it("link vencido não entra; destino só pode ser caminho do próprio site", async () => {
    const token = await pedirLink(env.DB, "velho@exemplo.com", "https://golpe.com/x");
    await env.DB.prepare("UPDATE contas_links SET expires_at = ? WHERE email = 'velho@exemplo.com'").bind(new Date(Date.now() - 1000).toISOString()).run();
    expect((await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token }) })).status).toBe(400);
    expect((await env.DB.prepare("SELECT destino FROM contas_links WHERE email = 'velho@exemplo.com'").first<{ destino: string }>())).toBeNull();
    const t2 = await pedirLink(env.DB, "velho@exemplo.com", "//golpe.com");
    const r = await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token: t2 }) });
    expect(await r.json()).toMatchObject({ destino: "/conta" });
  });

  it("sessão de autor não abre o painel; sair e apagar a conta", async () => {
    const token = await pedirLink(env.DB, "apagar@exemplo.com", "/conta");
    const cookie = cookieDe(await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token }) }), CONTA);
    expect((await api("/admin/config", { headers: { cookie } })).status).toBe(401);
    expect((await api("/conta/perfil", { method: "PUT", headers: { cookie }, body: JSON.stringify({ nome: "Fulana de Tal" }) })).status).toBe(200);
    expect(await (await api("/conta/estado", { headers: { cookie } })).json()).toMatchObject({ conta: { nome: "Fulana de Tal" } });
    expect((await api("/conta/apagar", { method: "POST", headers: { cookie } })).status).toBe(200);
    expect(await env.DB.prepare("SELECT 1 FROM contas WHERE email = 'apagar@exemplo.com'").first()).toBeNull();
    expect(await (await api("/conta/estado", { headers: { cookie } })).json()).toMatchObject({ conta: null });
  });

  it("pedir link muitas vezes seguidas é barrado", async () => {
    const headers = { "cf-connecting-ip": "6.6.6.6" };
    for (let i = 0; i < 5; i++) await api("/conta/link", { method: "POST", headers, body: JSON.stringify({ email: `x${i}@exemplo.com` }) });
    expect((await api("/conta/link", { method: "POST", headers, body: JSON.stringify({ email: "y@exemplo.com" }) })).status).toBe(429);
  });

  it("Google: manda ao Google com state e PKCE; na volta confere o state e o público do token", async () => {
    const u = new URL(urlDoGoogle({ clientId: "cliente-teste", volta: "https://site.test/api/conta/google/volta", state: "s1", desafio: "d1" }));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ client_id: "cliente-teste", response_type: "code", scope: "openid email profile", state: "s1", code_challenge: "d1", code_challenge_method: "S256" });

    const ida = await api("/conta/google?destino=/chamadas/y");
    expect(ida.status).toBe(302);
    const state = new URL(ida.headers.get("location")!).searchParams.get("state")!;
    const oauth = cookieDe(ida, "__Host-wp_oauth");
    expect(oauth).toContain(state);

    // Recusa volta para a página de entrar com aviso (é o navegador da pessoa, não um programa).
    const recusa = async (q: string) => {
      const r = await api(`/conta/google/volta?${q}`, { headers: { cookie: oauth } });
      return `${r.status} ${r.headers.get("location")} ${cookieDe(r, CONTA) ? "entrou" : "fora"}`;
    };
    expect(await recusa("code=bom&state=outro")).toBe("302 /conta/entrar?erro=google fora"); // state diferente do cookie
    expect(await recusa(`code=outro-app&state=${state}`)).toBe("302 /conta/entrar?erro=google fora"); // token de outro aplicativo
    // certo: cria a conta e volta para o destino
    const v = await api(`/conta/google/volta?code=bom&state=${state}`, { headers: { cookie: oauth } });
    expect(v.status).toBe(302);
    expect(v.headers.get("location")).toBe("/chamadas/y");
    const cookie = cookieDe(v, CONTA);
    expect(await (await api("/conta/estado", { headers: { cookie } })).json()).toMatchObject({ conta: { email: "autora.google@gmail.com", nome: "Autora Google" } });
    // Mesmo e-mail depois pelo link: é a mesma conta.
    const token = await pedirLink(env.DB, "autora.google@gmail.com", "/conta");
    await api("/conta/entrar", { method: "POST", body: JSON.stringify({ token }) });
    expect((await env.DB.prepare("SELECT count(*) n FROM contas WHERE email = 'autora.google@gmail.com'").first<{ n: number }>())?.n).toBe(1);
  });

  it("Google sem e-mail confirmado não entra", async () => {
    const ida = await api("/conta/google");
    const state = new URL(ida.headers.get("location")!).searchParams.get("state")!;
    const r = await api(`/conta/google/volta?code=sem-email&state=${state}`, { headers: { cookie: cookieDe(ida, "__Host-wp_oauth") } });
    expect(r.headers.get("location")).toBe("/conta/entrar?erro=google");
    expect(await env.DB.prepare("SELECT 1 FROM contas WHERE google_sub = 'g-9'").first()).toBeNull();
  });
});
