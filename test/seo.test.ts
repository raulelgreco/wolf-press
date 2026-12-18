import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { resumir, separar } from "../worker/seo";

const ORIGIN = "https://site.test";
const BASE = "https://exemplo.com.br"; // SITE_URL do wrangler.jsonc
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "2.2.2.2", ...init.headers },
  });

async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "raul@teste.dev", password: "senha-de-teste-123" }) });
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
      body: JSON.stringify({ email: "raul@teste.dev", password: "errada" }),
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

describe("seções", () => {
  type Secoes = { ordem: string[]; itens: Record<string, { ativa: boolean; nome: Record<string, string>; texto: Record<string, string> }> };
  const ler = async (cookie: string) => ((await (await api("/admin/config", { headers: { cookie } })).json()) as { secoes: Secoes }).secoes;
  const salvar = (cookie: string, s: Secoes) => api("/admin/config/secoes", { method: "PUT", headers: { cookie }, body: JSON.stringify(s) });

  it("seção desligada: 404 em todos os idiomas e fora do sitemap", async () => {
    const cookie = await login();
    const padrao = await ler(cookie);
    const { id } = (await (await api("/admin/items/projeto", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "P", slug: "proj-secao" }) })).json()) as { id: string };
    expect(id).toBeTruthy();
    const off = structuredClone(padrao);
    off.itens.palestras!.ativa = false;
    off.itens.projetos!.ativa = false;
    expect((await salvar(cookie, off)).status).toBe(200);
    for (const p of ["/palestras", "/en/palestras", "/projetos", "/projetos/proj-secao"]) expect((await SELF.fetch(`${ORIGIN}${p}`)).status, p).toBe(404);
    expect((await SELF.fetch(`${ORIGIN}/publicacoes`)).status).toBe(200);
    const mapa = await (await SELF.fetch(`${ORIGIN}/sitemap.xml`)).text();
    expect(mapa).not.toContain(`${BASE}/palestras`);
    expect(mapa).not.toContain(`${BASE}/projetos`);
    expect(mapa).toContain(`${BASE}/publicacoes`);
    expect((await salvar(cookie, padrao)).status).toBe(200);
    expect((await SELF.fetch(`${ORIGIN}/palestras`)).status).toBe(200);
  });

  it("nome trocado só em português: título muda em pt, os outros idiomas ficam com o padrão", async () => {
    const cookie = await login();
    const padrao = await ler(cookie);
    const novo = structuredClone(padrao);
    novo.itens.publicacoes!.nome.pt = "Livros";
    expect((await salvar(cookie, novo)).status).toBe(200);
    expect(await (await SELF.fetch(`${ORIGIN}/publicacoes`)).text()).toMatch(/<title data-seo>Livros \|/);
    expect(await (await SELF.fetch(`${ORIGIN}/en/publicacoes`)).text()).toMatch(/<title data-seo>Publications \|/);
    await salvar(cookie, padrao);
  });

  it("ordem precisa ter as 8 seções, sem repetir nem inventar; Início e Reflexões não desligam", async () => {
    const cookie = await login();
    const padrao = await ler(cookie);
    expect(padrao.ordem).toEqual(["inicio", "noticias", "sobre", "publicacoes", "atuacao", "palestras", "projetos", "contato"]);
    expect((await salvar(cookie, { ...padrao, ordem: padrao.ordem.slice(0, 7) })).status).toBe(400);
    expect((await salvar(cookie, { ...padrao, ordem: [...padrao.ordem.slice(0, 7), "inicio"] })).status).toBe(400);
    expect((await salvar(cookie, { ...padrao, ordem: [...padrao.ordem.slice(0, 7), "loja"] })).status).toBe(400);
    const sem = structuredClone(padrao);
    sem.itens.noticias!.ativa = false;
    sem.itens.contato!.ativa = false;
    expect((await salvar(cookie, sem)).status).toBe(200);
    expect((await SELF.fetch(`${ORIGIN}/noticias`)).status).toBe(200);
    const r = await api("/contact", { method: "POST", body: JSON.stringify({ name: "Ana", email: "ana@x.com", subject: "palestra", body: "Olá, tudo bem?" }) });
    expect(r.status).toBe(404);
    await salvar(cookie, padrao);
  });
});
