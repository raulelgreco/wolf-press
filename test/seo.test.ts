import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { resumir, robots, separar } from "../worker/seo";

const ORIGIN = "https://site.test";
const BASE = env.SITE_URL; // o do wrangler.jsonc de cada instalação
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "2.2.2.2", ...init.headers },
  });

async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }) });
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}
async function publicar(cookie: string, slug: string, seo: Record<string, unknown>) {
  const r = await api("/admin/posts", {
    method: "POST",
    headers: { cookie },
    body: JSON.stringify({ title: `Matéria ${slug}`, slug, excerpt: "Resumo da matéria para o Google.", body: "Texto.", published: true, seo }),
  });
  expect(r.status).toBe(201);
}

describe("prévia de tema no site", () => {
  const NOTURNO = "00000000-0000-4000-8000-000000000303";
  it("só quem está no painel vê o tema e a faixa; os demais veem o site normal", async () => {
    const anon = await (await SELF.fetch(`${ORIGIN}/?previa-tema=${NOTURNO}`)).text();
    expect(anon).not.toContain("#14161a");
    expect(anon).not.toContain("data-previa-tema");
    const cookie = await login();
    const html = await (await SELF.fetch(`${ORIGIN}/?previa-tema=${NOTURNO}`, { headers: { cookie } })).text();
    expect(html).toContain("--color-papel:#14161a");
    expect(html).toContain("data-previa-tema");
    expect(html).toContain("Noturno");
    expect(html).toContain('href="/admin#/aparencia/temas"');
    expect(html).not.toMatch(/data-previa-tema[^>]*<script/);
    const outro = await (await SELF.fetch(`${ORIGIN}/?previa-tema=00000000-0000-4000-8000-000000009999`, { headers: { cookie } })).text();
    expect(outro).not.toContain("data-previa-tema");
    const ruim = await (await SELF.fetch(`${ORIGIN}/?previa-tema=%22%3E%3Cscript%3E`, { headers: { cookie } })).text();
    expect(ruim).not.toContain("data-previa-tema");
  });
});

describe("SEO", () => {
  it("aparência: a página leva o <style> com as cores e fontes da configuração", async () => {
    const html = await (await SELF.fetch(`${ORIGIN}/`)).text();
    expect(html).toContain("--color-lima:#c4d428");
    expect(html).toContain('--font-texto:"Literata Variable", Georgia, serif');
    const cookie = await login();
    const cfg = (await (await api("/admin/config", { headers: { cookie } })).json()) as { aparencia: { cores: Record<string, string> } };
    const mudar = (lima: string) =>
      api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...cfg.aparencia, cores: { ...cfg.aparencia.cores, lima } }) });
    expect((await mudar("#ff0000")).status).toBe(200);
    expect(await (await SELF.fetch(`${ORIGIN}/sobre`)).text()).toContain("--color-lima:#ff0000");
    await mudar("#c4d428");
  });

  it("SEO: article:author é o autor da matéria", async () => {
    const cookie = await login();
    const r = await api("/admin/authors", { method: "POST", headers: { cookie }, body: JSON.stringify({ name: "Bia Souza" }) });
    const { id } = (await r.json()) as { id: string };
    const p = await api("/admin/posts", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({ title: "Da Bia", slug: "da-bia", excerpt: "Resumo.", body: "Texto.", published: true, authorId: id }),
    });
    expect(p.status).toBe(201);
    const html = await (await SELF.fetch(`${ORIGIN}/materias/da-bia`)).text();
    expect(html).toContain('<meta data-seo property="article:author" content="Bia Souza">');
    expect(html).toContain('"author":{"@type":"Person","name":"Bia Souza"');
  });

  it("idioma desligado: 404, fora do sitemap e do hreflang", async () => {
    const cookie = await login();
    await publicar(cookie, "lang-off", {});
    const idiomas = (ativos: string[]) => api("/admin/config/idiomas", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ativos }) });
    expect((await idiomas(["en"])).status).toBe(200);
    expect((await SELF.fetch(`${ORIGIN}/it/materias/lang-off`)).status).toBe(404);
    expect((await SELF.fetch(`${ORIGIN}/es`)).status).toBe(404);
    const en = await SELF.fetch(`${ORIGIN}/en/materias/lang-off`);
    expect(en.status).toBe(200);
    const html = await en.text();
    expect(html).toContain('hreflang="en-US"');
    expect(html).not.toContain('hreflang="it-IT"');
    const mapa = await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text();
    expect(mapa).toContain(`${BASE}/en/materias/lang-off`);
    expect(mapa).not.toContain(`${BASE}/it/`);
    expect(mapa).not.toContain(`${BASE}/es/`);
    // pt é sempre ligado e não entra na lista
    expect((await idiomas(["pt", "en"])).status).toBe(400);
    expect((await idiomas(["en", "it", "es"])).status).toBe(200);
    expect((await SELF.fetch(`${ORIGIN}/it/materias/lang-off`)).status).toBe(200);
  });

  it("marca do painel: Wolf Press por padrão; com \"site\", o painel usa o ícone do site", async () => {
    const cookie = await login();
    const cfg = (await (await api("/admin/config", { headers: { cookie } })).json()) as { aparencia: Record<string, unknown> };
    const icone = async () => (await (await SELF.fetch(`${ORIGIN}/admin`)).text()).match(/<link rel="icon"[^>]*>/)?.[0] ?? "";
    const mudar = (painel: string) => api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...cfg.aparencia, painel }) });
    expect((await mudar("sistema")).status).toBe(200);
    expect(await icone()).toContain("/wolf-press-64.png");
    expect((await mudar("site")).status).toBe(200);
    expect(await icone()).toContain("/favicon.svg");
    expect((await mudar("outro")).status).toBe(400);
    await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(cfg.aparencia) });
  });

  it("separa idioma e resume Markdown", () => {
    expect(separar("/en/sobre/")).toEqual(["en", "/sobre"]);
    expect(separar("/materias/x")).toEqual(["pt", "/materias/x"]);
    expect(separar("/en")).toEqual(["en", "/"]);
    expect(resumir("## Oi\n\nUm [link](https://x.y) e **negrito**")).toBe("Oi Um link e negrito");
  });

  it("matéria chega com título, descrição, canônico, idiomas e dados estruturados no HTML", async () => {
    await publicar(await login(), "seo-ok", { title: "Título para o Google", description: "Descrição escolhida", keyword: "google" });
    const r = await SELF.fetch(`${ORIGIN}/en/materias/seo-ok`);
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('<html lang="en-US"');
    expect(html).toContain("<title data-seo>Título para o Google | ");
    expect(html).toContain('name="description" content="Descrição escolhida"');
    expect(html).toContain(`rel="canonical" href="${BASE}/en/materias/seo-ok"`);
    expect(html).toContain(`hreflang="pt-BR" href="${BASE}/materias/seo-ok"`);
    expect(html).toContain('"@type":"BlogPosting"');
    expect(html).toContain('property="og:type" content="article"');
  });

  it("área do autor existe (só em português) e fica fora dos buscadores", async () => {
    for (const c of ["/conta", "/conta/entrar", "/conta/textos/0b6c3f7e-1d2a-4c5b-9e8f-0123456789ab"]) {
      const r = await SELF.fetch(`${ORIGIN}${c}`);
      expect(r.status).toBe(200);
      expect(await r.text()).toContain('content="noindex, follow"');
    }
    expect((await SELF.fetch(`${ORIGIN}/en/conta`)).status).toBe(404);
  });

  it("endereço que não existe responde 404 e não é indexado", async () => {
    const r = await SELF.fetch(`${ORIGIN}/materias/nao-existe`);
    expect(r.status).toBe(404);
    expect(await r.text()).toContain('content="noindex, follow"');
  });

  it("página escondida do Google sai do sitemap; sitemap e robots existem", async () => {
    const cookie = await login();
    await publicar(cookie, "visivel", {});
    await publicar(cookie, "escondida", { noindex: true });
    const html = await (await SELF.fetch(`${ORIGIN}/materias/escondida`)).text();
    expect(html).toContain('content="noindex, follow"');
    const xml = await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text();
    expect(xml).toContain(`<loc>${BASE}/materias/visivel</loc>`);
    expect(xml).toContain(`${BASE}/it/materias/visivel`);
    expect(xml).not.toContain("escondida");
    expect(await (await SELF.fetch(`${ORIGIN}/robots.txt`)).text()).toContain(`Sitemap: ${BASE}/sitemap.xml`);
  });

  it("www vai para o endereço sem www", async () => {
    const r = await SELF.fetch("https://www.site.test/sobre", { redirect: "manual" });
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://site.test/sobre");
  });

  it("telefone, WhatsApp e horário do site são salvos e vão ao público", async () => {
    const cookie = await login();
    const dados = { name: "Site", telefone: "(44) 3000-0000", whatsapp: "(44) 99999-0000", horario: "Segunda a sexta | 08:00 - 18:00\nDomingo | Fechado" };
    expect((await api("/admin/pages/site", { method: "PUT", headers: { cookie }, body: JSON.stringify(dados) })).status).toBe(200);
    const site = (await (await api("/site")).json<{ site: Record<string, string> }>()).site;
    expect(site).toMatchObject({ telefone: dados.telefone, whatsapp: dados.whatsapp, horario: dados.horario });
  });

  it("recusa código de verificação inválido", async () => {
    const cookie = await login();
    const r = await api("/admin/pages/site", {
      method: "PUT",
      headers: { cookie },
      body: JSON.stringify({ name: "Site", seo: { google: "<script>" } }),
    });
    expect(r.status).toBe(400);
  });
});

describe("arquivos do build", () => {
  it("arquivo que não existe responde 404 sem cache (não vira a página do site)", async () => {
    const r = await SELF.fetch(`${ORIGIN}/assets/nao-existe-123.js`);
    expect(r.status).toBe(404);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});

import { FORMATOS, formatar } from "../app/editor-formatos";
describe("editor", () => {
  const f = (t: string) => FORMATOS.find((x) => x.titulo === t)!;
  it("formata a seleção e as linhas", () => {
    expect(formatar("olá mundo", 4, 9, f("Negrito")).texto).toBe("olá **mundo**");
    expect(formatar("", 0, 0, f("Link")).texto).toBe("[texto do link](https://)");
    expect(formatar("a\nb", 0, 3, f("Lista numerada")).texto).toBe("1. a\n2. b");
    expect(formatar("## velho", 3, 3, f("Subtítulo")).texto).toBe("### velho");
  });
});

describe("histórico de versões", () => {
  it("guarda a versão anterior a cada gravação", async () => {
    const cookie = await login();
    const mk = (title: string, id?: string) =>
      api(id ? `/admin/posts/${id}` : "/admin/posts", { method: id ? "PUT" : "POST", headers: { cookie }, body: JSON.stringify({ title, slug: "versoes", body: "x" }) });
    const { id } = (await (await mk("Primeira")).json()) as { id: string };
    await mk("Segunda", id);
    const lista = (await (await api(`/admin/revisions/post/${id}`, { headers: { cookie } })).json()) as { id: string; title: string }[];
    expect(lista.map((r) => r.title)).toEqual(["Primeira"]);
    const v = (await (await api(`/admin/revision/${lista[0]!.id}`, { headers: { cookie } })).json()) as { title: string };
    expect(v.title).toBe("Primeira");
  });
});

describe("lixeira e ações em lote", () => {
  it("excluir manda para a lixeira; restaurar devolve; excluir para sempre apaga", async () => {
    const cookie = await login();
    const h = { cookie };
    const { id } = (await (await api("/admin/posts", { method: "POST", headers: h, body: JSON.stringify({ title: "Lixo", slug: "lixo", body: "x", published: true }) })).json()) as { id: string };
    expect((await api(`/admin/posts/${id}`, { method: "DELETE", headers: h })).status).toBe(200);
    expect((await api("/posts/lixo")).status).toBe(404);
    const lixeira = (await (await api("/admin/trash", { headers: h })).json()) as { id: string; title: string }[];
    expect(lixeira.find((t) => t.id === id)?.title).toBe("Lixo");
    expect((await api(`/admin/trash/${id}/restaurar`, { method: "POST", headers: h })).status).toBe(200);
    expect((await api("/posts/lixo")).status).toBe(200);
    // endereço ocupado por outra matéria: não restaura por cima
    await api(`/admin/posts/${id}`, { method: "DELETE", headers: h });
    await api("/admin/posts", { method: "POST", headers: h, body: JSON.stringify({ title: "Outra", slug: "lixo", body: "x" }) });
    expect((await api(`/admin/trash/${id}/restaurar`, { method: "POST", headers: h })).status).toBe(409);
    await api(`/admin/trash/${id}`, { method: "DELETE", headers: h });
    expect(((await (await api("/admin/trash", { headers: h })).json()) as { id: string }[]).some((t) => t.id === id)).toBe(false);
  });

  it("publica várias de uma vez", async () => {
    const cookie = await login();
    const h = { cookie };
    const mk = async (slug: string) => ((await (await api("/admin/posts", { method: "POST", headers: h, body: JSON.stringify({ title: slug, slug, body: "x" }) })).json()) as { id: string }).id;
    const ids = [await mk("lote-a"), await mk("lote-b")];
    expect((await api("/posts/lote-a")).status).toBe(404);
    expect((await api("/admin/posts/lote", { method: "POST", headers: h, body: JSON.stringify({ ids, acao: "publicar" }) })).status).toBe(200);
    expect((await api("/posts/lote-a")).status).toBe(200);
    expect((await api("/posts/lote-b")).status).toBe(200);
  });
});

describe("biblioteca de imagens e painel inicial", () => {
  it("guarda nome e descrição, conta o uso e não deixa excluir imagem em uso", async () => {
    const cookie = await login();
    const h = { cookie };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0]);
    const up = await SELF.fetch(`${ORIGIN}/api/admin/media`, { method: "POST", body: png, headers: { cookie, origin: ORIGIN, "x-nome": encodeURIComponent("capa ç <x>.png") } });
    expect(up.status).toBe(201);
    const { id } = (await up.json()) as { id: string };
    await api(`/admin/media/${id}`, { method: "PATCH", headers: h, body: JSON.stringify({ alt: "Uma capa" }) });
    await api("/admin/posts", { method: "POST", headers: h, body: JSON.stringify({ title: "Com capa", slug: "com-capa", body: "x", cover: id }) });
    const m = ((await (await api("/admin/media", { headers: h })).json()) as { id: string; name: string; alt: string; uso: number }[]).find((x) => x.id === id)!;
    expect(m).toMatchObject({ name: "capa ç x.png", alt: "Uma capa", uso: 1 });
    expect((await api(`/admin/media/${id}`, { method: "DELETE", headers: h })).status).toBe(409);
  });

  it("detalhes do anexo: título, legenda e descrição, como no WordPress", async () => {
    const cookie = await login();
    const h = { cookie };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0]);
    const up = await SELF.fetch(`${ORIGIN}/api/admin/media`, { method: "POST", body: png, headers: { cookie, origin: ORIGIN, "x-nome": "foto.png" } });
    const { id } = (await up.json()) as { id: string };
    // cada campo salva sozinho, sem apagar os outros
    expect((await api(`/admin/media/${id}`, { method: "PATCH", headers: h, body: JSON.stringify({ alt: "Mar ao fim da tarde" }) })).status).toBe(200);
    expect((await api(`/admin/media/${id}`, { method: "PATCH", headers: h, body: JSON.stringify({ name: "  Pôr do sol  ", legenda: "Foto de 2026", descricao: "Tirada em Santos." }) })).status).toBe(200);
    const m = ((await (await api("/admin/media", { headers: h })).json()) as Record<string, unknown>[]).find((x) => x.id === id)!;
    expect(m).toMatchObject({ name: "Pôr do sol", alt: "Mar ao fim da tarde", legenda: "Foto de 2026", descricao: "Tirada em Santos." });
    // o site mostra a legenda embaixo da imagem (a descrição fica só no painel, como no WordPress)
    const pub = await SELF.fetch(`${ORIGIN}/api/media/${id}/legenda`);
    expect(await pub.json()).toEqual({ legenda: "Foto de 2026" });
    expect(pub.headers.get("cache-control")).toMatch(/max-age/);
    expect(await (await SELF.fetch(`${ORIGIN}/api/media/nao-existe/legenda`)).json()).toEqual({ legenda: "" });
    expect((await api(`/admin/media/${id}`, { method: "PATCH", headers: h, body: JSON.stringify({ name: "x".repeat(121) }) })).status).toBe(400);
    expect((await api(`/admin/media/${id}`, { method: "PATCH", headers: h, body: JSON.stringify({}) })).status).toBe(400);
  });

  it("resumo do painel traz os números", async () => {
    const cookie = await login();
    const r = (await (await api("/admin/resumo", { headers: { cookie } })).json()) as Record<string, unknown>;
    expect(r).toHaveProperty("posts");
    expect(typeof r.visitas).toBe("number");
    expect(Array.isArray(r.maisLidas)).toBe(true);
  });
});

describe("segurança", () => {
  it("http vai para https", async () => {
    const r = await SELF.fetch("http://site.test/sobre", { redirect: "manual" });
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://site.test/sobre");
  });

  it("página tem CSP com número único que bate com os scripts, HSTS e proteção contra iframe", async () => {
    const r = await SELF.fetch(`${ORIGIN}/`);
    const csp = r.headers.get("content-security-policy") ?? "";
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    const html = await r.text();
    // JSON-LD é só dado (o navegador não executa), não precisa do número.
    const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]).filter((s) => !s.includes("ld+json"));
    expect(scripts.length).toBeGreaterThan(0);
    for (const s of scripts) expect(s).toContain(`nonce="${nonce}"`);
    expect(r.headers.get("strict-transport-security")).toContain("max-age=");
    expect(r.headers.get("x-frame-options")).toBe("DENY");
    // número novo a cada visita
    const outro = (await SELF.fetch(`${ORIGIN}/`)).headers.get("content-security-policy");
    expect(outro).not.toBe(csp);
  });

  it("API e painel ficam fora dos buscadores e com CSP fechada", async () => {
    const r = await api("/site");
    expect(r.headers.get("x-robots-tag")).toContain("noindex");
    expect(r.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect((await SELF.fetch(`${ORIGIN}/admin`)).headers.get("x-robots-tag")).toContain("noindex");
  });

  it("recusa envio grande demais", async () => {
    const r = await api("/contact", { method: "POST", body: JSON.stringify({ name: "x".repeat(1_100_000) }) });
    expect(r.status).toBe(413);
  });

  it("sair de todos os aparelhos derruba todas as sessões", async () => {
    const a = await login();
    const b = await login();
    expect((await api("/auth/logout-all", { method: "POST", headers: { cookie: a } })).status).toBe(200);
    expect((await api("/admin/posts", { headers: { cookie: b } })).status).toBe(401);
  });

  it("gravação sem origem é recusada", async () => {
    const cookie = await login();
    const r = await SELF.fetch(`${ORIGIN}/api/admin/posts`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: "{}" });
    expect(r.status).toBe(403);
  });
});

describe("cache da página", () => {
  it("página nunca responde 304 nem fica guardada (o número da CSP muda a cada visita)", async () => {
    const r1 = await SELF.fetch(`${ORIGIN}/sobre`);
    expect(r1.headers.get("etag")).toBeNull();
    expect(r1.headers.get("cache-control")).toBe("no-store");
    const r2 = await SELF.fetch(`${ORIGIN}/sobre`, { headers: { "if-none-match": "*", "if-modified-since": new Date().toUTCString() } });
    expect(r2.status).toBe(200);
  });
});

describe("limites e restauração (auditoria)", () => {
  const tentar = (ipFalso: string) =>
    SELF.fetch(`${ORIGIN}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": ipFalso },
      body: JSON.stringify({ email: "admin@teste.dev", password: "errada" }),
    });

  it("a 6ª tentativa de login é bloqueada", async () => {
    const st: number[] = [];
    for (let i = 0; i < 6; i++) st.push((await tentar("9.9.9.1")).status);
    expect(st.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(st[5]).toBe(429);
  });

  it("tentativas simultâneas não furam o limite", async () => {
    const st = await Promise.all(Array.from({ length: 12 }, () => tentar("9.9.9.2").then((r) => r.status)));
    expect(st.filter((s) => s === 401).length).toBeLessThanOrEqual(5);
  });

  it("envio sem tamanho declarado é recusado", async () => {
    const corpo = new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode("{}")), c.close()) });
    const r = await SELF.fetch(`${ORIGIN}/api/contact`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: corpo, duplex: "half" } as RequestInit);
    expect(r.status).toBe(413);
  });

  it("não restaura projeto por cima de outro com o mesmo endereço", async () => {
    const cookie = await login();
    const h = { cookie };
    const novo = (title: string) =>
      api("/admin/items/projeto", { method: "POST", headers: h, body: JSON.stringify({ title, slug: "mesmo-endereco" }) }).then((r) => r.json() as Promise<{ id: string }>);
    const { id } = await novo("Antigo");
    await api(`/admin/items/projeto/${id}`, { method: "DELETE", headers: h });
    await novo("Novo");
    expect((await api(`/admin/trash/${id}/restaurar`, { method: "POST", headers: h })).status).toBe(409);
  });
});

describe("privacidade", () => {
  it("página existe, aparece no sitemap e é editável no painel", async () => {
    const d = (await (await api("/site")).json()) as { privacidade: { title: string; body: string } };
    expect(d.privacidade.title).toBe("Privacidade");
    expect(d.privacidade.body).toContain("LGPD");
    const html = await (await SELF.fetch(`${ORIGIN}/privacidade`)).text();
    expect(html).toContain("<title data-seo>Privacidade | ");
    expect(await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text()).toContain(`${BASE}/privacidade`);
    const cookie = await login();
    const r = await api("/admin/pages/privacidade", { method: "PUT", headers: { cookie }, body: JSON.stringify({ title: "Privacidade", body: "Novo texto." }) });
    expect(r.status).toBe(200);
  });
});

describe("publicações", () => {
  it("o endereço antigo /artigos leva para /publicacoes (também nos outros idiomas)", async () => {
    const r = await SELF.fetch(`${ORIGIN}/artigos`, { redirect: "manual" });
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe(`${ORIGIN}/publicacoes`);
    expect((await SELF.fetch(`${ORIGIN}/en/artigos`, { redirect: "manual" })).headers.get("location")).toBe(`${ORIGIN}/en/publicacoes`);
    expect(await (await SELF.fetch(`${ORIGIN}/publicacoes`)).text()).toContain("<title data-seo>Publicações | ");
  });
});

describe("menus", () => {
  type Item = { tipo: string; ref: string; rotulo: Record<string, string>; filhos: Item[] };
  type Menus = { principal: Item[]; rodape: Item[] };
  const salvar = (cookie: string, m: Menus) => api("/admin/config/menus", { method: "PUT", headers: { cookie }, body: JSON.stringify(m) });
  const vazio = { pt: "", en: "", it: "", es: "" };

  it("menu do site de exemplo (8 itens, mesmos nomes) e no rodapé também", async () => {
    const r = (await (await api("/site")).json()) as { config: { menus: Menus }; paginas: { id: string; slug: string }[] };
    const { itensDoMenu } = await import("../app/menus");
    const { DICT } = await import("../app/i18n");
    for (const m of [r.config.menus.principal, r.config.menus.rodape]) {
      const l = itensDoMenu(m as never, r.paginas as never, [], DICT.pt, "pt");
      expect(l.map((x) => x.nome)).toEqual(["Início", "Notícias", "Sobre", "Publicações", "Atuação", "Palestras", "Projetos", "Contato"]);
      expect(l.map((x) => x.to)).toEqual(["/", "/noticias", "/sobre", "/publicacoes", "/atuacao", "/palestras", "/projetos", "/contato"]);
    }
  });

  it("recusa link javascript:, 3 níveis e mais de 30 itens", async () => {
    const cookie = await login();
    const ok = { principal: [{ tipo: "link", ref: "/busca", rotulo: { ...vazio, pt: "Buscar" }, filhos: [] }], rodape: [] };
    expect((await salvar(cookie, { ...ok, principal: [{ tipo: "link", ref: "javascript:alert(1)", rotulo: vazio, filhos: [] }] })).status).toBe(400);
    expect((await salvar(cookie, { ...ok, principal: [{ tipo: "link", ref: "//mal.com", rotulo: vazio, filhos: [] }] })).status).toBe(400);
    const neto = { tipo: "inicio", ref: "", rotulo: vazio, filhos: [] };
    const filho = { tipo: "inicio", ref: "", rotulo: vazio, filhos: [neto] };
    expect((await salvar(cookie, { ...ok, principal: [{ tipo: "inicio", ref: "", rotulo: vazio, filhos: [filho] }] })).status).toBe(400);
    expect((await salvar(cookie, { ...ok, principal: Array(31).fill(neto) })).status).toBe(400);
    const antes = ((await (await api("/admin/config", { headers: { cookie } })).json()) as { menus: Menus }).menus;
    expect((await salvar(cookie, ok)).status).toBe(200);
    await salvar(cookie, antes);
  });

  it("formulário de contato só funciona com uma página de contato publicada", async () => {
    const cookie = await login();
    const id = "00000000-0000-4000-8000-000000000107";
    const p = (await (await api(`/admin/paginas/${id}`, { headers: { cookie } })).json()) as Record<string, unknown>;
    const put = (published: boolean) => api(`/admin/paginas/${id}`, { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...p, published }) });
    await put(false);
    const r = await api("/contact", { method: "POST", body: JSON.stringify({ name: "Ana", email: "ana@x.com", subject: "palestra", body: "Olá, tudo bem?" }) });
    expect(r.status).toBe(404);
    await put(true);
  });
});

describe("páginas criadas (B4)", () => {
  const pagina = (cookie: string, d: Record<string, unknown>, id?: string) =>
    api(id ? `/admin/paginas/${id}` : "/admin/paginas", { method: id ? "PUT" : "POST", headers: { cookie }, body: JSON.stringify(d) });
  const base = { tipo: "repositorio", modelo: "lista", title: "Material das aulas", published: true };

  it("página criada tem título, existe nos idiomas ligados e sai do ar como rascunho", async () => {
    const cookie = await login();
    const { id } = (await (await pagina(cookie, { ...base, slug: "aulas" })).json()) as { id: string };
    const html = await (await SELF.fetch(`${ORIGIN}/aulas`)).text();
    expect(html).toMatch(/<title data-seo>Material das aulas \|/);
    expect((await SELF.fetch(`${ORIGIN}/en/aulas`)).status).toBe(200);
    expect(await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text()).toContain(`${BASE}/aulas`);
    await pagina(cookie, { ...base, slug: "aulas", published: false }, id);
    expect((await SELF.fetch(`${ORIGIN}/aulas`)).status).toBe(404);
    expect(await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text()).not.toContain(`${BASE}/aulas`);
  });

  it("endereço trocado: o antigo leva ao novo (301), também em outro idioma e nos itens", async () => {
    const cookie = await login();
    const { id } = (await (await pagina(cookie, { ...base, slug: "velho-end" })).json()) as { id: string };
    await pagina(cookie, { ...base, slug: "novo-end" }, id);
    for (const [de, para] of [["/velho-end", "/novo-end"], ["/en/velho-end", "/en/novo-end"], ["/velho-end/x", "/novo-end/x"]]) {
      const r = await SELF.fetch(`${ORIGIN}${de}`, { redirect: "manual" });
      expect(r.status, de).toBe(301);
      expect(new URL(r.headers.get("location")!).pathname).toBe(para);
    }
  });

  it("tipos novos: página de cada tipo com título; item de produto tem página própria, foto de galeria não", async () => {
    const cookie = await login();
    const criar = async (tipo: string, modelo: string, slug: string, title: string) =>
      ((await (await pagina(cookie, { tipo, modelo, slug, title, published: true })).json()) as { id: string }).id;
    const ids: Record<string, string> = {};
    for (const [tipo, modelo] of [["portfolio", "mosaico"], ["galeria", "grade"], ["produtos", "grade"], ["repositorio", "lista"], ["texto", "simples"]] as const) {
      ids[tipo] = await criar(tipo, modelo!, `t-${tipo}`, `Título ${tipo}`);
      expect(await (await SELF.fetch(`${ORIGIN}/t-${tipo}`)).text(), tipo).toMatch(new RegExp(`<title data-seo>Título ${tipo} \\|`));
    }
    const item = (pid: string, d: Record<string, unknown>) =>
      api(`/admin/paginas/${pid}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ published: true, ...d }) });
    expect((await item(ids.produtos!, { title: "Caneca", slug: "caneca", extra: { preco: "R$ 30", botao: { rotulo: "Comprar", link: "5544999998888" } } })).status).toBe(201);
    expect(await (await SELF.fetch(`${ORIGIN}/t-produtos/caneca`)).text()).toMatch(/<title data-seo>Caneca \|/);
    expect((await item(ids.galeria!, { title: "Foto", slug: "foto" })).status).toBe(201);
    expect((await SELF.fetch(`${ORIGIN}/t-galeria/foto`)).status).toBe(404);
    // Repositório: a página pública traz nome, tipo e tamanho do arquivo de cada item.
    const up = await SELF.fetch(`${ORIGIN}/api/admin/media`, { method: "POST", headers: { cookie, origin: ORIGIN, "x-nome": "aula.pdf" }, body: "%PDF-1.4 x" });
    const { id: arq } = (await up.json()) as { id: string };
    await item(ids.repositorio!, { title: "Aula 1", extra: { arquivo: arq, categoria: "Física" } });
    const r = (await (await api("/paginas/t-repositorio")).json()) as { arquivos: Record<string, { name: string; mime: string; bytes: number }> };
    expect(r.arquivos[arq]).toEqual({ name: "aula.pdf", mime: "application/pdf", bytes: 10 });
  });

  it("leva 2: página de cada tipo novo com título; evento e curso têm página própria, pessoa da equipe não", async () => {
    const cookie = await login();
    const ids: Record<string, string> = {};
    for (const [tipo, modelo] of [["equipe", "grade"], ["servicos", "cartoes"], ["planos", "colunas"], ["perguntas", "sanfona"], ["depoimentos", "grade"], ["eventos", "lista"], ["cursos", "grade"], ["linhadotempo", "vertical"], ["institucional", "alternado"], ["clientes", "logos"]] as const) {
      ids[tipo] = ((await (await pagina(cookie, { tipo, modelo, slug: `l2-${tipo}`, title: `Leva2 ${tipo}`, published: true })).json()) as { id: string }).id;
      expect(await (await SELF.fetch(`${ORIGIN}/l2-${tipo}`)).text(), tipo).toMatch(new RegExp(`<title data-seo>Leva2 ${tipo} \\|`));
    }
    const item = (pid: string, d: Record<string, unknown>) =>
      api(`/admin/paginas/${pid}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ published: true, ...d }) });
    expect((await item(ids.eventos!, { title: "Feira", slug: "feira", date: "2027-03-14", place: "Maringá" })).status).toBe(201);
    expect(await (await SELF.fetch(`${ORIGIN}/l2-eventos/feira`)).text()).toMatch(/<title data-seo>Feira \|/);
    expect((await item(ids.cursos!, { title: "Python", slug: "python" })).status).toBe(201);
    expect((await SELF.fetch(`${ORIGIN}/l2-cursos/python`)).status).toBe(200);
    expect((await item(ids.equipe!, { title: "Ana", slug: "ana" })).status).toBe(201);
    expect((await SELF.fetch(`${ORIGIN}/l2-equipe/ana`)).status).toBe(404);
  });

  it("leva 3: página de cada tipo novo com título; vaga tem página própria, link não", async () => {
    const cookie = await login();
    const ids: Record<string, string> = {};
    for (const [tipo, modelo] of [["videos", "grade"], ["podcast", "lista"], ["links", "botoes"], ["vagas", "lista"], ["cardapio", "secoes"], ["glossario", "alfabetico"], ["documentos", "tabela"], ["unidades", "cartoes"], ["apresentacao", "landing"], ["formulario", "simples"]] as const) {
      ids[tipo] = ((await (await pagina(cookie, { tipo, modelo, slug: `l3-${tipo}`, title: `Leva3 ${tipo}`, published: true })).json()) as { id: string }).id;
      expect(await (await SELF.fetch(`${ORIGIN}/l3-${tipo}`)).text(), tipo).toMatch(new RegExp(`<title data-seo>Leva3 ${tipo} \\|`));
    }
    const item = (pid: string, d: Record<string, unknown>) =>
      api(`/admin/paginas/${pid}/itens`, { method: "POST", headers: { cookie }, body: JSON.stringify({ published: true, ...d }) });
    expect((await item(ids.vagas!, { title: "Designer", slug: "designer" })).status).toBe(201);
    expect(await (await SELF.fetch(`${ORIGIN}/l3-vagas/designer`)).text()).toMatch(/<title data-seo>Designer \|/);
    expect((await item(ids.links!, { title: "Instagram", slug: "insta", url: "https://instagram.com" })).status).toBe(201);
    expect((await SELF.fetch(`${ORIGIN}/l3-links/insta`)).status).toBe(404);
  });

  it("a página só deixa incorporar vídeo do YouTube sem rastreio e do Vimeo", async () => {
    const csp = (await SELF.fetch(`${ORIGIN}/`)).headers.get("content-security-policy") ?? "";
    expect(csp).toContain("frame-src https://www.youtube-nocookie.com https://player.vimeo.com");
  });

  it("páginas de categoria e endereços que não existem", async () => {
    expect(await (await SELF.fetch(`${ORIGIN}/categorias/filosofia`)).text()).toMatch(/<title data-seo>Filosofia \|/);
    expect(await (await SELF.fetch(`${ORIGIN}/en/categorias/filosofia`)).text()).toMatch(/<title data-seo>Philosophy \|/);
    for (const p of ["/categorias/culinaria", "/nada-aqui", "/palestras/um-item", "/projetos/nao-existe", "/pt/sobre"]) expect((await SELF.fetch(`${ORIGIN}${p}`)).status, p).toBe(404);
    expect((await SELF.fetch(`${ORIGIN}/sobre`)).status).toBe(200);
  });
});

describe("site escondido dos buscadores (ESCONDER_DOS_BUSCADORES)", () => {
  it("robots.txt bloqueia tudo quando escondido", async () => {
    expect(await robots("https://x.test", true).text()).toBe("User-agent: *\nDisallow: /\n");
    expect(await robots("https://x.test").text()).toContain("Allow: /");
  });
});

import { rede } from "../app/components/redes";
describe("ícone das redes", () => {
  it("reconhece a rede pelo endereço", () => {
    expect(rede("https://www.facebook.com/editora")).toBe("facebook");
    expect(rede("https://youtube.com/@editora")).toBe("youtube");
    expect(rede("https://youtu.be/abc")).toBe("youtube");
    expect(rede("https://wa.me/5544999990000")).toBe("whatsapp");
    expect(rede("https://api.whatsapp.com/send?phone=55")).toBe("whatsapp");
    expect(rede("https://exemplo.com")).toBeNull();
  });
});
