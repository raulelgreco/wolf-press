// Cadastro com senha (ou Google), confirmação do e-mail, "esqueci a senha" e níveis: admin > editor > organizador > autor.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { pedirLink } from "../worker/contas";

const ORIGIN = "https://site.test";
let ip = 10;
const api = (path: string, init: RequestInit & { json?: unknown } = {}) => {
  const { json, ...rest } = init;
  return SELF.fetch(`${ORIGIN}/api${path}`, {
    ...rest,
    headers: { origin: ORIGIN, "cf-connecting-ip": `5.5.5.${ip++}`, ...(json ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json ? JSON.stringify(json) : rest.body,
  });
};
const cookieDe = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0]!;
/** Simula o clique no link do e-mail (o link é criado como o servidor cria). */
const clicarLink = async (email: string, destino = "/conta") => {
  const token = await pedirLink(env.DB, email, destino);
  const r = await api("/conta/entrar", { method: "POST", json: { token } });
  return { r, cookie: cookieDe(r) };
};
const entrarAdmin = async () => cookieDe(await api("/auth/login", { method: "POST", json: { email: "admin@teste.dev", password: "senha-de-teste-123" } }));
const agora = new Date().toISOString();

beforeAll(async () => {
  await env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', '{\"ativo\":true}', ?)").bind(agora).run();
});

describe("cadastro com senha", () => {
  const SENHA = "senha-boa-123";
  const DADOS = { cpf: "529.982.247-25", telefone: "(44) 99999-0000", instituicao: "UEM", titulacao: "doutorado", termos: true };
  it("cria a conta, pede confirmação do e-mail e só então entra com a senha", async () => {
    expect((await api("/conta/cadastro", { method: "POST", json: { ...DADOS, nome: "Ana", email: "ana.cad@exemplo.com", senha: "curta" } })).status).toBe(400);
    expect((await api("/conta/cadastro", { method: "POST", json: { ...DADOS, nome: "Ana", email: "ana.cad@exemplo.com", senha: SENHA } })).status).toBe(200);
    const linha = await env.DB.prepare("SELECT nome, papel, confirmado, senha_hash FROM contas WHERE email = 'ana.cad@exemplo.com'").first<{ nome: string; papel: string; confirmado: number; senha_hash: string }>();
    expect(linha).toMatchObject({ nome: "Ana", papel: "autor", confirmado: 0 });
    expect(linha!.senha_hash).not.toContain(SENHA);
    expect((await api("/conta/login", { method: "POST", json: { email: "ana.cad@exemplo.com", senha: SENHA } })).status).toBe(403);
    await clicarLink("ana.cad@exemplo.com");
    expect((await env.DB.prepare("SELECT confirmado FROM contas WHERE email = 'ana.cad@exemplo.com'").first<{ confirmado: number }>())!.confirmado).toBe(1);
    expect((await api("/conta/login", { method: "POST", json: { email: "ana.cad@exemplo.com", senha: "errada-123" } })).status).toBe(401);
    const r = await api("/conta/login", { method: "POST", json: { email: "ANA.cad@exemplo.com", senha: SENHA } });
    expect(r.status).toBe(200);
    const estado = await (await api("/conta/estado", { headers: { cookie: cookieDe(r) } })).json<{ conta: { email: string; papel: string } }>();
    expect(estado.conta).toMatchObject({ email: "ana.cad@exemplo.com", papel: "autor" });
  });

  it("e-mail já confirmado não se cadastra de novo", async () => {
    expect((await api("/conta/cadastro", { method: "POST", json: { ...DADOS, nome: "Outra", email: "ana.cad@exemplo.com", senha: "outra-senha-123" } })).status).toBe(409);
  });

  it("esqueci a senha: o link do e-mail entra e a pessoa grava uma senha nova", async () => {
    const { cookie } = await clicarLink("ana.cad@exemplo.com", "/conta/nova-senha");
    expect((await api("/conta/senha", { method: "PUT", headers: { cookie }, json: { senha: "senha-nova-456" } })).status).toBe(200);
    expect((await api("/conta/login", { method: "POST", json: { email: "ana.cad@exemplo.com", senha: SENHA } })).status).toBe(401);
    expect((await api("/conta/login", { method: "POST", json: { email: "ana.cad@exemplo.com", senha: "senha-nova-456" } })).status).toBe(200);
  });
});

describe("níveis atribuídos no painel", () => {
  let admin = "";
  let idBia = "";
  let bia = "";
  beforeAll(async () => {
    admin = await entrarAdmin();
    bia = (await clicarLink("bia.niv@exemplo.com")).cookie;
    idBia = (await env.DB.prepare("SELECT id FROM contas WHERE email = 'bia.niv@exemplo.com'").first<{ id: string }>())!.id;
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('pniv', 'chamadas-niv', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
      env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('cniv', 'pniv', 'Chamada Níveis', '2099-12-31', 'niveis', ?, ?, ?)").bind(JSON.stringify({ organizadores: "bia.niv@exemplo.com" }), agora, agora),
    ]);
  });

  it("o painel lista os cadastrados e só quem administra muda o nível", async () => {
    expect((await api("/admin/contas")).status).toBe(401);
    const lista = await (await api("/admin/contas", { headers: { cookie: admin } })).json<{ id: string; email: string; papel: string }[]>();
    expect(lista.find((x) => x.email === "bia.niv@exemplo.com")).toMatchObject({ papel: "autor" });
    expect((await api(`/admin/contas/${idBia}`, { method: "PUT", headers: { cookie: admin }, json: { papel: "chefe" } })).status).toBe(400);
  });

  it("organizador: só quem tem o nível organizador (ou maior) avalia a chamada em que está", async () => {
    // Está na chamada, mas é autor: não organiza.
    expect(await (await api("/conta/organizacao", { headers: { cookie: bia } })).json()).toEqual([]);
    expect((await api(`/admin/contas/${idBia}`, { method: "PUT", headers: { cookie: admin }, json: { papel: "organizador" } })).status).toBe(200);
    const o = await (await api("/conta/organizacao", { headers: { cookie: bia } })).json<{ id: string }[]>();
    expect(o.map((x) => x.id)).toContain("cniv");
    // Organizador não entra no painel.
    expect((await api("/admin/contas", { headers: { cookie: bia } })).status).toBe(401);
  });

  it("editor entra no painel e vê todas as chamadas, mas não mexe nos níveis; admin mexe", async () => {
    await api(`/admin/contas/${idBia}`, { method: "PUT", headers: { cookie: admin }, json: { papel: "editor" } });
    expect((await api("/auth/me", { headers: { cookie: bia } }).then((r) => r.json())) as object).toMatchObject({ admin: true, papel: "editor" });
    expect((await api("/admin/paginas", { headers: { cookie: bia } })).status).toBe(200);
    expect((await api("/admin/contas", { headers: { cookie: bia } })).status).toBe(403);
    expect((await api(`/admin/contas/${idBia}`, { method: "PUT", headers: { cookie: bia }, json: { papel: "admin" } })).status).toBe(403);
    // Configurações (e-mail dos avisos, aparência, idiomas, menus...) são só do administrador; ler continua liberado.
    expect((await api("/admin/config", { headers: { cookie: bia } })).status).toBe(200);
    expect((await api("/admin/config/contas", { method: "PUT", headers: { cookie: bia }, json: { ativo: false } })).status).toBe(403);
    expect((await api("/admin/config/email", { method: "PUT", headers: { cookie: bia }, json: {} })).status).toBe(403);
    expect((await api("/admin/pages/site", { method: "PUT", headers: { cookie: bia }, json: {} })).status).toBe(403);
    const o = await (await api("/conta/organizacao", { headers: { cookie: bia } })).json<{ id: string }[]>();
    expect(o.map((x) => x.id)).toContain("cniv");
    await api(`/admin/contas/${idBia}`, { method: "PUT", headers: { cookie: admin }, json: { papel: "admin" } });
    expect((await api("/admin/contas", { headers: { cookie: bia } })).status).toBe(200);
  });
});
