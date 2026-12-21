import { env, SELF } from "cloudflare:test";
import { nomesTema } from "../app/temas";
import type { Categoria } from "../worker/config";
import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, estiloDaAparencia } from "../worker/config";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "1.1.1.2", ...init.headers },
  });
async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }) });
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

describe("fundo do site", () => {
  const ID = "11111111-2222-4333-8444-555555555555";
  const a = (fundo: Cfg["aparencia"]["fundo"]) => estiloDaAparencia({ ...CONFIG_PADRAO.aparencia, fundo });
  it("sem imagem não pinta fundo", () => {
    expect(a({ imagem: null, modo: "cobrir" })).not.toContain("background-image");
  });
  it("cobrir: imagem fixa só na tela grande; repetir: textura", () => {
    const c = a({ imagem: ID, modo: "cobrir" });
    expect(c).toContain(`body{background-image:url(/api/media/${ID});background-size:cover;background-position:center`);
    expect(c).toMatch(/@media \(min-width:1024px\)\{body\{background-attachment:fixed\}\}/);
    const r = a({ imagem: ID, modo: "repetir" });
    expect(r).toContain("background-repeat:repeat");
    expect(r).not.toContain("cover");
  });
  it("o painel recusa imagem que não é da Mídia", async () => {
    const cookie = await login();
    const cfg = (await (await api("/admin/config", { headers: { cookie } })).json()) as Cfg;
    expect(cfg.aparencia.fundo).toEqual({ imagem: null, modo: "cobrir" });
    const put = (fundo: unknown) => api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...cfg.aparencia, fundo }) });
    expect((await put({ imagem: "x);}body{color:red", modo: "cobrir" })).status).toBe(400);
    expect((await put({ imagem: ID, modo: "esticar" })).status).toBe(400);
    expect((await put({ imagem: ID, modo: "repetir" })).status).toBe(200);
    expect((await put({ imagem: null, modo: "cobrir" })).status).toBe(200);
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

describe("itensDoMenu", () => {
  it("segue a ordem, usa o rótulo do idioma (ou o nome da página), tira rascunho e monta submenus", async () => {
    const { itensDoMenu } = await import("../app/menus");
    const { DICT } = await import("../app/i18n");
    const vazio = { pt: "", en: "", it: "", es: "" };
    const paginas = [
      { id: "p1", slug: "sobre", title: "Quem sou", tipo: "texto" },
      { id: "p2", slug: "livros", title: "Livros", tipo: "publicacoes" },
    ];
    const categorias = [{ chave: "filosofia", nomes: { pt: "Filosofia", en: "Philosophy", it: "", es: "" }, cor: "terra" as const, subtemas: [] }];
    const menu = [
      { tipo: "inicio" as const, ref: "", rotulo: vazio, filhos: [] },
      { tipo: "pagina" as const, ref: "p1", rotulo: { ...vazio, pt: "Sobre", en: "About" }, filhos: [
        { tipo: "pagina" as const, ref: "p2", rotulo: vazio, filhos: [] },
        { tipo: "pagina" as const, ref: "rascunho", rotulo: vazio, filhos: [] },
      ] },
      { tipo: "pagina" as const, ref: "apagada", rotulo: { ...vazio, pt: "Some" }, filhos: [] },
      { tipo: "categoria" as const, ref: "filosofia", rotulo: vazio, filhos: [] },
      { tipo: "link" as const, ref: "https://exemplo.com", rotulo: { ...vazio, pt: "Fora" }, filhos: [] },
    ];
    const pt = itensDoMenu(menu, paginas, categorias, DICT.pt, "pt");
    expect(pt.map((x) => [x.to, x.nome])).toEqual([["/", "Início"], ["/sobre", "Sobre"], ["/categorias/filosofia", "Filosofia"], ["https://exemplo.com", "Fora"]]);
    expect(pt[1]!.filhos.map((x) => [x.to, x.nome])).toEqual([["/livros", "Livros"]]);
    const it_ = itensDoMenu(menu, paginas, categorias, DICT.it, "it");
    // Sem rótulo no idioma: página e categoria usam o próprio nome (que já vem traduzido); link volta ao rótulo em português.
    expect(it_.map((x) => x.nome)).toEqual([DICT.it.inicio, "Quem sou", "Filosofia", "Fora"]);
    expect(itensDoMenu(menu, paginas, categorias, DICT.en, "en")[1]!.nome).toBe("About");
  });
});

describe("tipos da leva 3", () => {
  it("os 10 tipos existem, com modelo e nomes nos 4 idiomas", async () => {
    const { tipoDe } = await import("../app/tipos");
    for (const id of ["videos", "podcast", "links", "vagas", "cardapio", "glossario", "documentos", "unidades", "apresentacao", "formulario"]) {
      const t = tipoDe(id);
      expect(t, id).toBeTruthy();
      expect(t!.modelos.length, id).toBeGreaterThan(0);
      for (const l of ["pt", "en", "it", "es"] as const) expect(t!.nome[l] && t!.descricao[l], `${id} ${l}`).toBeTruthy();
    }
    expect((tipoDe("vagas")!.itens || { paginaPropria: null }).paginaPropria).toBe(true);
  });
  it("letrasDoGlossario agrupa por letra sem acento, em ordem do idioma", async () => {
    const { letrasDoGlossario } = await import("../app/tipos");
    const g = letrasDoGlossario([{ title: "Ética" }, { title: "abelha" }, { title: "Água" }, { title: "Zinco" }, { title: "3D" }, { title: "" }], "pt-BR");
    expect(g.map(([l, xs]) => [l, xs.map((x) => x.title)])).toEqual([["#", ["3D"]], ["A", ["abelha", "Água"]], ["E", ["Ética"]], ["Z", ["Zinco"]]]);
  });
  it("embedDoVideo só aceita YouTube e Vimeo, e usa o endereço sem rastreio", async () => {
    const { embedDoVideo } = await import("../app/tipos");
    expect(embedDoVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedDoVideo("https://youtube.com/watch?t=5&v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedDoVideo("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedDoVideo("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedDoVideo("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
    for (const ruim of ["https://youtube.com.mal.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "http://youtu.be/dQw4w9WgXcQ", "https://mal.com/?u=https://youtu.be/dQw4w9WgXcQ", "https://vimeo.com/abc", ""])
      expect(embedDoVideo(ruim), ruim).toBe("");
  });
});

describe("tipos da leva 2", () => {
  it("todo tipo com itens tem campos para traduzir", async () => {
    const { TIPOS_PAGINA } = await import("../app/tipos");
    const { camposTraduzidos } = await import("../worker/traducao");
    for (const t of TIPOS_PAGINA) if (t.itens) expect(camposTraduzidos(t.id).length, t.id).toBeGreaterThan(0);
  });
  it("data impossível no formato aaaa-mm-dd não derruba a página", async () => {
    const { fmtDia, fmtPeriodo } = await import("../app/api");
    expect(fmtDia("2026-13-01")).toBe("2026-13-01");
    expect(fmtPeriodo("2026-00-10", "2026-01-05")).toMatch(/^2026-00-10 – /);
  });
  it("todo par tipo/modelo do registro tem desenho no site", async () => {
    const { TIPOS_PAGINA } = await import("../app/tipos");
    const { MODELOS } = await import("../app/routes/pagina");
    for (const t of TIPOS_PAGINA) for (const m of t.modelos) expect(MODELOS[`${t.id}/${m.id}`], `${t.id}/${m.id}`).toBeTypeOf("function");
  });
  it("separarEventos divide pela data de hoje; sem data ou data inválida fica em próximos", async () => {
    const { separarEventos } = await import("../app/tipos");
    const ev = (date: string, fim = "") => ({ date, extra: { fim } });
    const r = separarEventos([ev("2026-12-01"), ev("2027-01-10"), ev(""), ev("março"), ev("2026-12-10", "2026-12-20"), ev("2026-12-18")], "2026-12-18");
    expect(r.proximos.map((e) => e.date)).toEqual(["2026-12-10", "2026-12-18", "2027-01-10", "", "março"]);
    expect(r.realizados.map((e) => e.date)).toEqual(["2026-12-01"]);
  });
  it("linhasDoPlano: uma linha por item, sem vazias e sem marcador", async () => {
    const { linhasDoPlano } = await import("../app/tipos");
    expect(linhasDoPlano("- Suporte\n\n* E-mail  \n  Site pronto\n")).toEqual(["Suporte", "E-mail", "Site pronto"]);
    expect(linhasDoPlano("")).toEqual([]);
  });
  it("os 10 tipos existem, com modelo e nomes nos 4 idiomas", async () => {
    const { tipoDe } = await import("../app/tipos");
    for (const id of ["equipe", "servicos", "planos", "perguntas", "depoimentos", "eventos", "cursos", "linhadotempo", "institucional", "clientes"]) {
      const t = tipoDe(id);
      expect(t, id).toBeTruthy();
      expect(t!.modelos.length, id).toBeGreaterThan(0);
      for (const l of ["pt", "en", "it", "es"] as const) expect(t!.nome[l] && t!.descricao[l], `${id} ${l}`).toBeTruthy();
    }
    expect((tipoDe("eventos")!.itens || { paginaPropria: null }).paginaPropria).toBe(true);
    expect((tipoDe("equipe")!.itens || { paginaPropria: null }).paginaPropria).toBe(false);
  });
});

describe("camposDoItem", () => {
  it("dá os campos do tipo na ordem do registro, com o rótulo no idioma do painel", async () => {
    const { camposDoItem } = await import("../app/tipos");
    expect(camposDoItem("portfolio", "en").map((c) => c.campo)).toEqual(["subtitle", "date", "image", "galeria", "categoria", "url", "body"]);
    expect(camposDoItem("portfolio", "en")[0]!.rotulo).toBe("Status or client");
    expect(camposDoItem("produtos", "it").find((c) => c.campo === "preco")?.rotulo).toBe("Prezzo");
    expect(camposDoItem("publicacoes", "pt").map((c) => c.campo)).toContain("body");
    expect(camposDoItem("texto", "pt")).toEqual([]);
    expect(camposDoItem("nao-existe", "pt")).toEqual([]);
  });
});

describe("tipos de página", () => {
  it("todo tipo tem os 4 nomes, descrição e ao menos um modelo; ids únicos", async () => {
    const { TIPOS_PAGINA, tipoDe } = await import("../app/tipos");
    const ids = TIPOS_PAGINA.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TIPOS_PAGINA) {
      for (const l of ["pt", "en", "it", "es"] as const) expect(t.nome[l] && t.descricao[l], `${t.id} ${l}`).toBeTruthy();
      expect(t.modelos.length, t.id).toBeGreaterThan(0);
      for (const m of t.modelos) for (const l of ["pt", "en", "it", "es"] as const) expect(m.nome[l], `${t.id}/${m.id} ${l}`).toBeTruthy();
    }
    for (const id of ["noticias", "texto", "publicacoes", "trajetoria", "palestras", "portfolio", "galeria", "produtos", "repositorio", "contato"]) expect(tipoDe(id), id).toBeTruthy();
    expect(tipoDe("portfolio")!.modelos.map((m) => m.id)).toEqual(["projetos", "grade", "mosaico"]);
    expect((tipoDe("produtos")!.itens || { paginaPropria: null }).paginaPropria).toBe(true);
    expect((tipoDe("galeria")!.itens || { paginaPropria: null }).paginaPropria).toBe(false);
    expect(tipoDe("texto")!.itens).toBe(false);
    expect(tipoDe("nada")).toBeUndefined();
  });

  it("botão: WhatsApp vira wa.me; só https passa; o resto é recusado", async () => {
    const { linkDoBotao } = await import("../app/tipos");
    expect(linkDoBotao("+55 (44) 99999-0000")).toBe("https://wa.me/5544999990000");
    expect(linkDoBotao("https://loja.com/x")).toBe("https://loja.com/x");
    expect(linkDoBotao("javascript:alert(1)")).toBe("");
    expect(linkDoBotao("http://x.com")).toBe("");
    expect(linkDoBotao("123")).toBe("");
  });
});
