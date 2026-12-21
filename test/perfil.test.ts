// Inscrição completa (dados do autor) e entrada pela Microsoft e pelo ORCID.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { pedirLink, urlDoProvedor } from "../worker/contas";

const ORIGIN = "https://site.test";
let ip = 10;
const api = (path: string, init: RequestInit & { json?: unknown } = {}) => {
  const { json, ...rest } = init;
  return SELF.fetch(`${ORIGIN}/api${path}`, {
    redirect: "manual",
    ...rest,
    headers: { origin: ORIGIN, "cf-connecting-ip": `6.6.6.${ip++}`, ...(json ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json ? JSON.stringify(json) : rest.body,
  });
};
const cookieDe = (r: Response, nome: string) =>
  (r.headers.getSetCookie?.() ?? [r.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0] ?? "").find((c) => c.startsWith(`${nome}=`)) ?? "";
const CONTA = "__Host-wp_conta";
const PERFIL = { nome: "Ana Lima", cpf: "529.982.247-25", telefone: "(44) 99999-0000", instituicao: "Universidade Estadual", titulacao: "mestrado", lattes: "http://lattes.cnpq.br/1234567890123456", orcid: "0000-0002-1825-0097" };
const agora = new Date().toISOString();

beforeAll(async () => {
  await env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', '{\"ativo\":true}', ?)").bind(agora).run();
});

describe("inscrição com os dados do autor", () => {
  it("cadastro pede os dados, CPF válido e o aceite dos termos", async () => {
    const base = { ...PERFIL, email: "ana.perfil@exemplo.com", senha: "senha-boa-123" };
    expect((await api("/conta/cadastro", { method: "POST", json: base })).status).toBe(400); // sem aceite
    expect((await api("/conta/cadastro", { method: "POST", json: { ...base, termos: true, cpf: "111.111.111-11" } })).status).toBe(400);
    expect((await api("/conta/cadastro", { method: "POST", json: { ...base, termos: true, titulacao: "rei" } })).status).toBe(400);
    expect((await api("/conta/cadastro", { method: "POST", json: { ...base, termos: true } })).status).toBe(200);
    const k = await env.DB.prepare("SELECT cpf, telefone, instituicao, titulacao, lattes, orcid, termos_em FROM contas WHERE email = 'ana.perfil@exemplo.com'").first<Record<string, string>>();
    expect(k).toMatchObject({ cpf: "52998224725", instituicao: "Universidade Estadual", titulacao: "mestrado", orcid: "0000-0002-1825-0097" });
    expect(k!.termos_em).toBeTruthy();
  });

  it("sem os dados completos não envia texto; completou, pode", async () => {
    const token = await pedirLink(env.DB, "bia.perfil@exemplo.com", "/conta");
    const cookie = cookieDe(await api("/conta/entrar", { method: "POST", json: { token } }), CONTA);
    const estado = async () => (await (await api("/conta/estado", { headers: { cookie } })).json<{ conta: { completo: boolean } }>()).conta;
    expect((await estado()).completo).toBe(false);
    const f = new FormData();
    f.set("item", "qualquer");
    const r = await api("/conta/submissoes", { method: "POST", headers: { cookie }, body: f });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await r.json())).toMatch(/Complete/);
    expect((await api("/conta/perfil", { method: "PUT", headers: { cookie }, json: { ...PERFIL, cpf: "123" } })).status).toBe(400);
    expect((await api("/conta/perfil", { method: "PUT", headers: { cookie }, json: { ...PERFIL, termos: true } })).status).toBe(200);
    expect(await estado()).toMatchObject({ completo: true, nome: "Ana Lima", instituicao: "Universidade Estadual" });
  });
});

describe("entrar pela Microsoft e pelo ORCID", () => {
  it("monta o endereço de ida de cada um", () => {
    const ms = new URL(urlDoProvedor("microsoft", { clientId: "ms-teste", volta: "https://site.test/api/conta/microsoft/volta", state: "s1", desafio: "d1" }));
    expect(ms.origin + ms.pathname).toBe("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
    expect(Object.fromEntries(ms.searchParams)).toMatchObject({ client_id: "ms-teste", scope: "openid email profile", state: "s1", code_challenge: "d1" });
    const oc = new URL(urlDoProvedor("orcid", { clientId: "orcid-teste", volta: "https://site.test/api/conta/orcid/volta", state: "s2", desafio: "d2" }));
    expect(oc.origin + oc.pathname).toBe("https://orcid.org/oauth/authorize");
    expect(Object.fromEntries(oc.searchParams)).toMatchObject({ client_id: "orcid-teste", scope: "openid", state: "s2" });
  });

  it("ORCID não informa e-mail: a pessoa confirma o e-mail uma vez; depois entra direto", async () => {
    const volta = async () => {
      const ida = await api("/conta/orcid?destino=/chamadas/y");
      expect(ida.status).toBe(302);
      const state = new URL(ida.headers.get("location")!).searchParams.get("state")!;
      return api(`/conta/orcid/volta?code=bom&state=${state}`, { headers: { cookie: cookieDe(ida, "__Host-wp_oauth") } });
    };
    const v = await volta();
    expect(v.headers.get("location")).toBe("/conta/entrar?vincular=1");
    expect(cookieDe(v, CONTA)).toBe("");
    const vinculo = cookieDe(v, "__Host-wp_vinculo");
    expect(await (await api("/conta/vincular", { headers: { cookie: vinculo } })).json()).toMatchObject({ provedor: "orcid", nome: "Carla Orcid" });
    expect((await api("/conta/vincular", { method: "POST", headers: { cookie: vinculo }, json: { email: "carla@exemplo.com" } })).status).toBe(200);
    // O link vai para o e-mail com o vínculo guardado; o teste refaz o link como o servidor faz e "clica".
    const liga = await env.DB.prepare("SELECT liga FROM contas_links WHERE email = 'carla@exemplo.com'").first<{ liga: string }>();
    expect(JSON.parse(liga!.liga)).toMatchObject({ provedor: "orcid", sub: "0000-0002-1825-0097" });
    const token = await pedirLink(env.DB, "carla@exemplo.com", "/chamadas/y", JSON.parse(liga!.liga));
    const r = await api("/conta/entrar", { method: "POST", json: { token } });
    expect(r.status).toBe(200);
    expect(await env.DB.prepare("SELECT nome, orcid_sub, orcid FROM contas WHERE email = 'carla@exemplo.com'").first()).toMatchObject({ nome: "Carla Orcid", orcid_sub: "0000-0002-1825-0097", orcid: "0000-0002-1825-0097" });
    // Segunda vez: entra direto.
    const de_novo = await volta();
    expect(de_novo.headers.get("location")).toBe("/chamadas/y");
    expect(cookieDe(de_novo, CONTA)).not.toBe("");
  });

  it("Microsoft: e-mail da Microsoft vem como sugestão e também é confirmado uma vez", async () => {
    const ida = await api("/conta/microsoft");
    const state = new URL(ida.headers.get("location")!).searchParams.get("state")!;
    const v = await api(`/conta/microsoft/volta?code=bom&state=${state}`, { headers: { cookie: cookieDe(ida, "__Host-wp_oauth") } });
    expect(v.headers.get("location")).toBe("/conta/entrar?vincular=1");
    expect(await (await api("/conta/vincular", { headers: { cookie: cookieDe(v, "__Host-wp_vinculo") } })).json()).toMatchObject({ provedor: "microsoft", nome: "Davi Microsoft", email: "davi@outlook.com" });
    const ruim = await api(`/conta/microsoft/volta?code=outro-app&state=${state}`, { headers: { cookie: cookieDe(ida, "__Host-wp_oauth") } });
    expect(ruim.headers.get("location")).toBe("/conta/entrar?erro=microsoft");
  });

  it("botão de quem não tem chaves volta à tela de entrar com aviso", async () => {
    const r = await api("/conta/desconhecido");
    expect(r.status).toBe(404);
  });
});
