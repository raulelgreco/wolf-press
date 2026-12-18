import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://site.test";
export const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "3.3.3.3", ...init.headers },
  });
export async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "raul@teste.dev", password: "senha-de-teste-123" }) });
  expect(r.status).toBe(200);
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("migração das páginas", () => {
  it("cria as 8 páginas do site, liga os itens e guarda o redirecionamento antigo", async () => {
    const { results } = await env.DB.prepare("SELECT slug, tipo, modelo, title FROM paginas ORDER BY slug").all<Record<string, string>>();
    expect(results.map((r) => [r.slug, r.tipo, r.modelo])).toEqual([
      ["atuacao", "trajetoria", "areas"],
      ["contato", "contato", "formulario"],
      ["noticias", "noticias", "reflexoes"],
      ["palestras", "palestras", "catalogo"],
      ["privacidade", "texto", "simples"],
      ["projetos", "portfolio", "projetos"],
      ["publicacoes", "publicacoes", "agrupada"],
      ["sobre", "texto", "sobre"],
    ]);
    expect(results.find((r) => r.slug === "noticias")?.title).toBe("Reflexões");
    expect(results.find((r) => r.slug === "atuacao")?.title).toBe("Áreas de atuação");
    const sem = await env.DB.prepare("SELECT count(*) AS n FROM items WHERE pagina_id IS NULL").first<{ n: number }>();
    expect(sem?.n).toBe(0);
    expect((await env.DB.prepare("SELECT para FROM redirecionamentos WHERE de = '/artigos'").first<{ para: string }>())?.para).toBe("/publicacoes");
    await env.DB.prepare("INSERT INTO trash (id, kind, data, deleted_at) VALUES ('t-pag', 'pagina', '{}', 'x')").run();
    await env.DB.prepare("INSERT INTO translations (kind, ref, lang, data, updated_at) VALUES ('pagina', 'r', 'en', '{}', 'x')").run();
    await env.DB.prepare("INSERT INTO items (id, kind, pagina_id, title, created_at, updated_at) VALUES ('i-novo', 'qualquer', 'p', 'x', 'x', 'x')").run();
    const en = await env.DB.prepare("SELECT t.data FROM translations t JOIN paginas p ON p.id = t.ref WHERE t.kind = 'pagina' AND p.slug = 'noticias' AND t.lang = 'en'").first<{ data: string }>();
    expect(JSON.parse(en!.data).title).toBe("Reflections");
  });
});

const pagina = (cookie: string, d: Record<string, unknown>, id?: string) =>
  api(id ? `/admin/paginas/${id}` : "/admin/paginas", { method: id ? "PUT" : "POST", headers: { cookie }, body: JSON.stringify(d) });
const base = (slug: string, tipo = "repositorio", modelo = "lista") => ({ slug, tipo, modelo, title: `Página ${slug}`, published: true });

describe("páginas no painel", () => {
  it("cria, mostra no site e recusa endereço reservado, repetido ou troca de tipo", async () => {
    const cookie = await login();
    const r = await pagina(cookie, base("materiais"));
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: string };
    const pub = (await (await api("/paginas/materiais")).json()) as { pagina: { title: string; tipo: string }; itens: unknown[] };
    expect([pub.pagina.title, pub.pagina.tipo, pub.itens]).toEqual(["Página materiais", "repositorio", []]);
    for (const s of ["admin", "api", "materias", "en", "assets", "busca", "categorias"]) expect((await pagina(cookie, base(s))).status, s).toBe(400);
    expect((await pagina(cookie, base("materiais"))).status).toBe(409);
    expect((await pagina(cookie, base("x", "inventado"))).status).toBe(400);
    expect((await pagina(cookie, base("x", "portfolio", "inventado"))).status).toBe(400);
    expect((await pagina(cookie, { ...base("materiais"), tipo: "galeria", modelo: "grade" }, id)).status).toBe(400);
    expect((await pagina(cookie, { ...base("materiais"), published: false }, id)).status).toBe(200);
    expect((await api("/paginas/materiais")).status).toBe(404);
    const site = (await (await api("/site")).json()) as { paginas: { slug: string }[] };
    expect(site.paginas.some((p) => p.slug === "materiais")).toBe(false);
    expect(site.paginas.some((p) => p.slug === "sobre")).toBe(true);
  });

  it("trocar o endereço cria redirecionamentos encadeados; endereço reaproveitado apaga o antigo", async () => {
    const cookie = await login();
    const { id } = (await (await pagina(cookie, base("a-pag"))).json()) as { id: string };
    expect((await pagina(cookie, base("b-pag"), id)).status).toBe(200);
    expect((await pagina(cookie, base("c-pag"), id)).status).toBe(200);
    const destino = async (de: string) => ((await (await api(`/redirecionamento?de=${encodeURIComponent(de)}`)).json()) as { para: string | null }).para;
    expect(await destino("/a-pag")).toBe("/c-pag");
    expect(await destino("/b-pag")).toBe("/c-pag");
    expect(await destino("/b-pag/um-item")).toBe("/c-pag/um-item");
    expect(await destino("/nada")).toBeNull();
    expect((await pagina(cookie, base("a-pag"))).status).toBe(201);
    expect(await destino("/a-pag")).toBeNull();
  });

  it("itens por página: campos extras, endereço próprio só onde o tipo tem, e nunca sob outra página", async () => {
    const cookie = await login();
    const { id } = (await (await pagina(cookie, base("vitrine", "produtos", "grade"))).json()) as { id: string };
    const item = (d: Record<string, unknown>) => api(`/admin/paginas/${id}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify(d) });
    const r = await item({ title: "Caneca", slug: "caneca", extra: { preco: "R$ 40", botao: { rotulo: "Comprar", link: "+55 44 99999-0000" }, categoria: "Cozinha" } });
    expect(r.status).toBe(201);
    expect((await item({ title: "x", extra: { preco: "1", inventado: 1 } })).status).toBe(400);
    expect((await item({ title: "y", extra: { galeria: ["nao-e-id"] } })).status).toBe(400);
    const pub = (await (await api("/paginas/vitrine/caneca")).json()) as { item: { title: string; extra: { preco: string } } };
    expect([pub.item.title, pub.item.extra.preco]).toEqual(["Caneca", "R$ 40"]);
    expect((await api("/paginas/palestras/caneca")).status).toBe(404);
    const gal = (await (await pagina(cookie, base("fotos", "galeria", "mosaico"))).json()) as { id: string };
    const g = (await (await api(`/admin/paginas/${gal.id}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Foto", slug: "foto" }) })).json()) as { id: string };
    expect((await api(`/paginas/fotos/${g.id}`)).status).toBe(404); // galeria não tem página por item
  });

  it("excluir página leva os itens para a lixeira; restaurar devolve tudo", async () => {
    const cookie = await login();
    const { id } = (await (await pagina(cookie, base("apagavel", "portfolio", "grade"))).json()) as { id: string };
    await api(`/admin/paginas/${id}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Trabalho 1" }) });
    expect((await api(`/admin/paginas/${id}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);
    expect((await api("/paginas/apagavel")).status).toBe(404);
    expect((await env.DB.prepare("SELECT count(*) AS n FROM items WHERE pagina_id = ?").bind(id).first<{ n: number }>())?.n).toBe(0);
    expect((await api(`/admin/trash/${id}/restaurar`, { method: "POST", headers: { cookie } })).status).toBe(200);
    const pub = (await (await api("/paginas/apagavel")).json()) as { itens: { title: string }[] };
    expect(pub.itens.map((i) => i.title)).toEqual(["Trabalho 1"]);
  });

  it("páginas de hoje: itens cadastrados pelas telas antigas caem na página certa", async () => {
    const cookie = await login();
    const r = await api("/admin/items/palestra", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Palestra antiga" }) });
    expect(r.status).toBe(201);
    const pub = (await (await api("/paginas/palestras")).json()) as { itens: { title: string }[] };
    expect(pub.itens.some((i) => i.title === "Palestra antiga")).toBe(true);
  });

  it("matérias filtradas por categoria", async () => {
    const cookie = await login();
    await api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Só tecnologia", slug: "so-tec", published: true, tema: "tecnologia" }) });
    await api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Só filosofia", slug: "so-fil", published: true, tema: "filosofia" }) });
    const r = (await (await api("/posts?tema=tecnologia")).json()) as { posts: { tema: string }[] };
    expect(r.posts.length).toBeGreaterThan(0);
    expect(r.posts.every((p) => p.tema === "tecnologia")).toBe(true);
  });
});

describe("correções da revisão final (B4 leva 1)", () => {
  it("imagem usada só no texto final da página (opcoes) conta como em uso", async () => {
    const cookie = await login();
    const up = await SELF.fetch("https://site.test/api/admin/media", { method: "POST", headers: { cookie, origin: "https://site.test", "cf-connecting-ip": "3.3.3.3" }, body: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0]) });
    const { id: img } = (await up.json()) as { id: string };
    await api("/admin/paginas", { method: "POST", headers: { cookie }, body: JSON.stringify({ slug: "com-fim", tipo: "trajetoria", modelo: "areas", title: "T", opcoes: { fim: `![x](/api/media/${img})` } }) });
    const lista = (await (await api("/admin/media", { headers: { cookie } })).json()) as { id: string; uso: number }[];
    expect(lista.find((m) => m.id === img)?.uso).toBe(1);
  });

  it("página restaurada da lixeira tira o redirecionamento que ocupava o endereço dela", async () => {
    const cookie = await login();
    const criar = async (slug: string) => ((await (await api("/admin/paginas", { method: "POST", headers: { cookie }, body: JSON.stringify({ slug, tipo: "texto", modelo: "simples", title: slug, published: true }) })).json()) as { id: string }).id;
    const p = await criar("volta-x");
    await api(`/admin/paginas/${p}`, { method: "DELETE", headers: { cookie } });
    const q = await criar("volta-x");
    await api(`/admin/paginas/${q}`, { method: "PUT", headers: { cookie }, body: JSON.stringify({ slug: "volta-z", tipo: "texto", modelo: "simples", title: "z", published: true }) });
    expect((await api(`/admin/trash/${p}/restaurar`, { method: "POST", headers: { cookie } })).status).toBe(200);
    expect(((await (await api("/redirecionamento?de=/volta-x")).json()) as { para: string | null }).para).toBeNull();
  });

  it("item volta da lixeira mesmo se outra página tem item com o mesmo endereço", async () => {
    const cookie = await login();
    const pag = async (slug: string) => ((await (await api("/admin/paginas", { method: "POST", headers: { cookie }, body: JSON.stringify({ slug, tipo: "portfolio", modelo: "grade", title: slug }) })).json()) as { id: string }).id;
    const a = await pag("port-a");
    const b = await pag("port-b");
    const it = ((await (await api(`/admin/paginas/${a}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "x", slug: "igual" }) })).json()) as { id: string }).id;
    await api(`/admin/paginas/${b}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "y", slug: "igual" }) });
    await api(`/admin/paginas/${a}/itens/${it}`, { method: "DELETE", headers: { cookie } });
    expect((await api(`/admin/trash/${it}/restaurar`, { method: "POST", headers: { cookie } })).status).toBe(200);
  });

  it("arquivo com nome longo mantém a extensão", async () => {
    const cookie = await login();
    const nome = `${"a".repeat(150)}.pdf`;
    const r = await SELF.fetch("https://site.test/api/admin/media", { method: "POST", headers: { cookie, origin: "https://site.test", "cf-connecting-ip": "3.3.3.3", "x-nome": nome }, body: "%PDF-1.4" });
    expect(r.status).toBe(201);
  });

  it("link de menu com barra invertida é recusado", async () => {
    const cookie = await login();
    const vazio = { pt: "", en: "", it: "", es: "" };
    const r = await api("/admin/config/menus", { method: "PUT", headers: { cookie }, body: JSON.stringify({ principal: [{ tipo: "link", ref: "/\\mal.com", rotulo: vazio, filhos: [] }], rodape: [] }) });
    expect(r.status).toBe(400);
  });
});

describe("leva 2: campo destaque", () => {
  it("destaque só aceita sim/não e volta no item", async () => {
    const cookie = await login();
    const { id } = (await (await api("/admin/paginas", { method: "POST", headers: { cookie }, body: JSON.stringify({ slug: "planos-l2", tipo: "planos", modelo: "colunas", title: "Planos" }) })).json()) as { id: string };
    const ok = await api(`/admin/paginas/${id}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Pro", extra: { destaque: true, preco: "R$ 99" } }) });
    expect(ok.status).toBe(201);
    const l = (await (await api(`/admin/paginas/${id}/itens`, { headers: { cookie } })).json()) as { extra: { destaque?: boolean } }[];
    expect(l[0]!.extra.destaque).toBe(true);
    expect((await api(`/admin/paginas/${id}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "X", extra: { destaque: "sim" } }) })).status).toBe(400);
  });
});
