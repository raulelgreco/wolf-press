import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { api, login } from "./paginas.test";

describe("conteúdo de demonstração", () => {
  it("só o administrador vê e carrega", async () => {
    expect((await api("/admin/demo")).status).toBe(401);
    expect((await api("/admin/demo", { method: "POST" })).status).toBe(401);
  });

  it("recusa num site que já tem conteúdo e não mexe em nada", async () => {
    const cookie = await login();
    const antes = await env.DB.prepare("SELECT count(*) n FROM paginas").first<{ n: number }>();
    expect(await (await api("/admin/demo", { headers: { cookie } })).json()).toEqual({ vazio: false });
    const r = await api("/admin/demo", { method: "POST", headers: { cookie } });
    expect(r.status).toBe(409);
    expect(await env.DB.prepare("SELECT count(*) n FROM paginas").first<{ n: number }>()).toEqual(antes);
  });

  it("carrega num site vazio: páginas, matérias, itens, menus, categorias e imagens", async () => {
    const cookie = await login();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM posts"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM paginas WHERE slug != 'privacidade'"),
    ]);
    // Endereço antigo (página "contato" que foi renomeada e depois apagada) não pode esconder a página da demonstração.
    await env.DB.prepare("INSERT OR REPLACE INTO redirecionamentos (de, para, created_at) VALUES ('/contato', '/fale-conosco', '2026-01-01')").run();
    expect(await (await api("/admin/demo", { headers: { cookie } })).json()).toEqual({ vazio: true });
    const r = await api("/admin/demo", { method: "POST", headers: { cookie } });
    expect(r.status).toBe(200);
    expect(await (await api("/redirecionamento?de=%2Fcontato")).json()).toEqual({ para: null });

    const site = (await (await api("/site")).json()) as { site: { name: string }; config: { menus: { principal: { tipo: string; ref: string }[] }; categorias: { lista: { chave: string }[] } } };
    expect(site.site.name).toBe("Wolf Press Demo");
    expect(site.config.categorias.lista.length).toBeGreaterThanOrEqual(3);

    const paginas = (await env.DB.prepare("SELECT id, slug, tipo FROM paginas").all<{ id: string; slug: string; tipo: string }>()).results;
    const tipos = paginas.map((p) => p.tipo);
    for (const t of ["noticias", "texto", "portfolio", "produtos", "perguntas", "contato"]) expect(tipos).toContain(t);
    // O menu aponta para páginas que existem.
    const ids = new Set(paginas.map((p) => p.id));
    for (const i of site.config.menus.principal.filter((i) => i.tipo === "pagina")) expect(ids.has(i.ref)).toBe(true);

    const posts = (await env.DB.prepare("SELECT cover, tema, published FROM posts").all<{ cover: string; tema: string; published: number }>()).results;
    expect(posts.length).toBeGreaterThanOrEqual(6);
    expect(posts.every((p) => p.published === 1 && p.cover && p.tema)).toBe(true);
    const lista = (await (await api("/posts")).json()) as { posts: unknown[] };
    expect(lista.posts.length).toBeGreaterThanOrEqual(6);

    const itens = (await env.DB.prepare("SELECT pagina_id FROM items").all<{ pagina_id: string }>()).results;
    expect(itens.length).toBeGreaterThanOrEqual(10);
    expect(itens.every((i) => ids.has(i.pagina_id))).toBe(true);

    // Cada imagem tem linha na Mídia e arquivo no R2, em WebP.
    const midia = (await env.DB.prepare("SELECT id, mime, bytes, alt FROM media WHERE name LIKE 'demo-%'").all<{ id: string; mime: string; bytes: number; alt: string }>()).results;
    expect(midia.length).toBeGreaterThanOrEqual(8);
    for (const m of midia) {
      expect(m.mime).toBe("image/webp");
      expect(m.alt).not.toBe("");
      const obj = await env.MEDIA.get(m.id);
      expect(obj?.size).toBe(m.bytes);
      await obj?.arrayBuffer();
    }
    // Depois de carregada, o site não está mais vazio: carregar de novo é recusado.
    expect((await api("/admin/demo", { method: "POST", headers: { cookie } })).status).toBe(409);
  });
});
