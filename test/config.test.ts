import { env, SELF } from "cloudflare:test";
import { nomesTema } from "../app/temas";
import type { Categoria } from "../worker/config";
import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "../worker/config";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "1.1.1.2", ...init.headers },
  });
async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "raul@teste.dev", password: "senha-de-teste-123" }) });
  expect(r.status).toBe(200);
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}
type Cfg = typeof CONFIG_PADRAO;

describe("configuração", () => {
  it("/site traz aparência, rodapé e idiomas, nunca o e-mail", async () => {
    const { config } = (await (await api("/site")).json()) as { config: Partial<Cfg> };
    expect(config.aparencia?.cores.lima).toBe("#c4d428");
    expect(config.aparencia?.emblema).toBe("lobo");
    expect(config.rodape?.credito.nome).toBe("Agenzia Italia");
    expect(config.idiomas?.ativos).toEqual(["en", "it", "es"]);
    expect("email" in config).toBe(false);
  });

  it("cor fora de #rrggbb é recusada; maiúsculas viram minúsculas", async () => {
    const cookie = await login();
    const cfg = (await (await api("/admin/config", { headers: { cookie } })).json()) as Cfg;
    const com = (lima: string) => ({ ...cfg.aparencia, cores: { ...cfg.aparencia.cores, lima } });
    const put = (lima: string) => api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(com(lima)) });
    expect((await put("red;}</style><script>")).status).toBe(400);
    expect((await put("#12")).status).toBe(400);
    expect((await put("#C4D428")).status).toBe(200);
    const depois = (await (await api("/admin/config", { headers: { cookie } })).json()) as Cfg;
    expect(depois.aparencia.cores.lima).toBe("#c4d428");
  });

  it("chave faltando no banco cai no padrão, campo a campo", async () => {
    const antes = await env.DB.prepare("SELECT data FROM config WHERE key = 'rodape'").first<{ data: string }>();
    await env.DB.prepare("UPDATE config SET data = '{}' WHERE key = 'rodape'").run();
    await env.DB.prepare("UPDATE config SET data = ? WHERE key = 'idiomas'").bind("{}").run();
    const { config } = (await (await api("/site")).json()) as { config: Cfg };
    expect(config.rodape).toEqual(CONFIG_PADRAO.rodape);
    expect(config.idiomas).toEqual(CONFIG_PADRAO.idiomas);
    await env.DB.prepare("UPDATE config SET data = ? WHERE key = 'rodape'").bind(antes!.data).run();
    await env.DB.prepare("UPDATE config SET data = ? WHERE key = 'idiomas'").bind('{"ativos":["en","it","es"]}').run();
  });

  it("só quem está logado lê e grava; chave desconhecida é 404", async () => {
    expect((await api("/admin/config")).status).toBe(401);
    expect((await api("/admin/config/rodape", { method: "PUT", body: "{}" })).status).toBe(401);
    const cookie = await login();
    expect((await api("/admin/config/nada", { method: "PUT", headers: { cookie }, body: "{}" })).status).toBe(404);
  });

  it("imagem usada pela configuração conta como em uso", async () => {
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO media (id, mime, bytes, created_at) VALUES (?, 'image/png', 10, ?)").bind(id, new Date().toISOString()).run();
    const cookie = await login();
    const uso = async () => ((await (await api("/admin/media", { headers: { cookie } })).json()) as { id: string; uso: number }[]).find((m) => m.id === id)?.uso;
    expect(await uso()).toBe(0);
    const cfg = (await (await api("/admin/config", { headers: { cookie } })).json()) as Cfg;
    expect((await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...cfg.aparencia, mascote: id }) })).status).toBe(200);
    expect(await uso()).toBe(1);
    await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(cfg.aparencia) });
  });
});

describe("nomesTema (categorias da configuração)", () => {
  const lista: Categoria[] = [
    { chave: "filosofia", nomes: { pt: "Filosofia", en: "Philosophy", it: "", es: "Filosofía" }, cor: "terra", subtemas: [{ chave: "etica", nomes: { pt: "Ética", en: "Ethics", it: "", es: "" } }] },
  ];
  it("nome no idioma; vazio volta ao português; desconhecido = null", () => {
    expect(nomesTema(lista, "filosofia", "etica", "en")).toEqual({ tema: "Philosophy", subtema: "Ethics" });
    expect(nomesTema(lista, "filosofia", "etica", "it")).toEqual({ tema: "Filosofia", subtema: "Ética" });
    expect(nomesTema(lista, "filosofia", null, "es")).toEqual({ tema: "Filosofía", subtema: null });
    expect(nomesTema(lista, "culinaria", null, "pt")).toBeNull();
    expect(nomesTema(lista, null, null, "pt")).toBeNull();
  });
});

describe("chave de categoria nova", () => {
  it("sai do nome, sem acento, e não repete", async () => {
    const { chaveNova } = await import("../app/admin/telas/categorias");
    expect(chaveNova("Filosofia da Ciência", [])).toBe("filosofia-da-ciencia");
    expect(chaveNova("História", ["historia"])).toBe("historia-2");
    expect(chaveNova("História", ["historia", "historia-2"])).toBe("historia-3");
    expect(chaveNova("!!!", [])).toBe("categoria");
    expect(chaveNova("a".repeat(80), []).length).toBeLessThanOrEqual(40);
  });
});

describe("secoesDoMenu", () => {
  it("segue a ordem, tira as desligadas e usa o nome do idioma ou o padrão", async () => {
    const { secoesDoMenu, SECOES_PADRAO } = await import("../app/secoes");
    const { DICT } = await import("../app/i18n");
    const s = structuredClone(SECOES_PADRAO);
    s.ordem = ["inicio", "contato", "noticias", "sobre", "publicacoes", "atuacao", "palestras", "projetos"];
    s.itens.palestras.ativa = false;
    s.itens.publicacoes.nome.pt = "Livros";
    const pt = secoesDoMenu(s, DICT.pt, "pt");
    expect(pt.map((x) => x.to)).toEqual(["/", "/contato", "/noticias", "/sobre", "/publicacoes", "/atuacao", "/projetos"]);
    expect(pt.find((x) => x.id === "publicacoes")?.nome).toBe("Livros");
    expect(secoesDoMenu(s, DICT.en, "en").find((x) => x.id === "publicacoes")?.nome).toBe("Publications");
    s.itens.noticias.ativa = false; // nunca desliga
    expect(secoesDoMenu(s, DICT.pt, "pt").some((x) => x.id === "noticias")).toBe(true);
  });
});
