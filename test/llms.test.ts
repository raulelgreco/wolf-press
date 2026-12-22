import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { importKek, seal } from "../worker/aead";
import { gerarFicha, limparFicha } from "../worker/llms";

const post = (id: string, slug: string, extra: { published?: number; when?: string; seo?: string; body?: string } = {}) =>
  env.DB.prepare(
    "INSERT INTO posts (id, slug, title, excerpt, body, published, published_at, created_at, updated_at, seo) VALUES (?, ?, ?, 'Resumo do autor', ?, ?, ?, 'x', '2026-02-01T00:00:00Z', ?)",
  )
    .bind(id, slug, `Título ${slug}`, extra.body ?? "Texto com ![foto](/api/media/abc).", extra.published ?? 1, extra.when ?? "2026-01-01T00:00:00Z", extra.seo ?? "{}")
    .run();

const FICHA = { sobre: "Uma matéria sobre ética na inteligência artificial.", pontos: ["A IA não decide sozinha.", "Quem usa responde pelo uso."], perguntas: ["Quem responde pela IA?", "A IA pode ser neutra?"] };

describe("ficha da IA", () => {
  it("aceita só o formato pedido", () => {
    expect(limparFicha(JSON.stringify(FICHA))).toEqual(FICHA);
    expect(limparFicha("```json\n" + JSON.stringify(FICHA) + "\n```")).toEqual(FICHA);
    expect(limparFicha("não é JSON")).toBeNull();
    // Texto em volta do JSON (alguns modelos explicam antes) não derruba a ficha; JSON cortado pela metade, sim.
    expect(limparFicha("Aqui está a ficha:\n" + JSON.stringify(FICHA) + "\nEspero ter ajudado.")).toEqual(FICHA);
    expect(limparFicha(JSON.stringify(FICHA).slice(0, 80))).toBeNull();
    expect(limparFicha(JSON.stringify({ ...FICHA, pontos: ["só um"] }))).toBeNull();
    // Marcação que mudaria o arquivo Markdown (link, HTML) é descartada.
    expect(limparFicha(JSON.stringify({ ...FICHA, sobre: "Veja <script>x</script> agora" }))).toBeNull();
    expect(limparFicha(JSON.stringify({ ...FICHA, pontos: ["[clique](https://mal.com) aqui", ...FICHA.pontos] }))?.pontos).toEqual(FICHA.pontos);
  });

  it("gera a ficha ao publicar e mostra na versão Markdown", async () => {
    await post("f1", "etica-ia");
    const kek = await importKek(env.KEK);
    const sealed = await seal(kek, new TextEncoder().encode("chave-falsa"), "ai_key:kf");
    await env.DB.prepare("INSERT INTO ai_keys VALUES ('kf','anthropic','claude-opus-5-5',?, '-000','x')").bind(sealed).run();
    const ia = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(FICHA) }] }))) as typeof fetch;
    expect(await gerarFicha(env, "f1", ia)).toBe("ok");
    const r = await SELF.fetch("https://site.test/materias/etica-ia.md");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/markdown");
    const t = await r.text();
    expect(t).toContain("# Título etica-ia");
    expect(t).toContain("> " + FICHA.sobre);
    expect(t).toContain("## Pontos principais\n\n- A IA não decide sozinha.");
    expect(t).toContain("- Quem responde pela IA?");
    expect(t).toContain("![foto](https://exemplo.com.br/api/media/abc)");
    // Resposta ruim depois não apaga a ficha boa.
    const ruim = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: "oi" }] }))) as typeof fetch;
    expect(await gerarFicha(env, "f1", ruim)).toBe("falhou");
    expect(await (await SELF.fetch("https://site.test/materias/etica-ia.md")).text()).toContain(FICHA.sobre);
  });
});

describe("llms.txt", () => {
  it("lista as matérias públicas com o link .md e esconde rascunho, agendada e fora dos buscadores", async () => {
    await post("l1", "publica");
    await post("l2", "rascunho", { published: 0 });
    await post("l3", "agendada", { when: "2999-01-01T00:00:00Z" });
    await post("l4", "escondida", { seo: '{"noindex":true}' });
    const r = await SELF.fetch("https://site.test/llms.txt");
    expect(r.status).toBe(200);
    const t = await r.text();
    expect(t).toMatch(/^# /);
    expect(t).toContain("/materias/publica.md");
    for (const s of ["rascunho", "agendada", "escondida"]) {
      expect(t).not.toContain(`/materias/${s}.md`);
      expect((await SELF.fetch(`https://site.test/materias/${s}.md`)).status).toBe(404);
    }
    expect(await (await SELF.fetch("https://site.test/robots.txt")).text()).toContain("/llms.txt");
  });

  it("a página da matéria aponta para a versão em Markdown", async () => {
    await post("l5", "com-link");
    const html = await (await SELF.fetch("https://site.test/materias/com-link")).text();
    expect(html).toContain('<link data-seo rel="alternate" type="text/markdown" href="https://exemplo.com.br/materias/com-link.md">');
  });
});

describe("velocidade da página inicial", () => {
  it("anuncia no <head> a capa do destaque (a matéria mais recente)", async () => {
    await env.DB.prepare(
      "INSERT INTO posts (id, slug, title, excerpt, body, cover, published, published_at, created_at, updated_at) VALUES ('v1','velha','V','','x','capa-velha',1,'2020-01-01T00:00:00Z','x','x'), ('v2','nova','N','','x','capa-nova',1,'2026-06-01T00:00:00Z','x','x')",
    ).run();
    const html = await (await SELF.fetch("https://site.test/")).text();
    expect(html).toContain('<link data-seo rel="preload" as="image" fetchpriority="high" href="/api/media/capa-nova">');
    expect(html).not.toContain("capa-velha");
  });
});

describe("security.txt", () => {
  it("diz a quem avisar uma falha, com o e-mail público do site; sem e-mail, não existe", async () => {
    expect((await SELF.fetch("https://site.test/.well-known/security.txt")).status).toBe(404);
    await env.DB.prepare("UPDATE pages SET data = json_set(data, '$.email', 'contato@exemplo.com.br') WHERE key = 'site'").run();
    const r = await SELF.fetch("https://site.test/.well-known/security.txt");
    expect(r.status).toBe(200);
    const t = await r.text();
    expect(t).toContain("Contact: mailto:contato@exemplo.com.br");
    expect(t).toMatch(/Expires: \d{4}-\d{2}-\d{2}T/);
    expect(t).toContain("Canonical: https://exemplo.com.br/.well-known/security.txt");
  });
});

describe("endereços antigos do WordPress", () => {
  it("?cat=, ?p=, ?page_id= e parecidos mandam de vez para o mesmo endereço sem eles", async () => {
    for (const q of ["?cat=25", "?p=1", "?page_id=3449", "?tag=food", "?cat=25&paged=2"]) {
      const r = await SELF.fetch(`https://site.test/${q}`, { redirect: "manual" });
      expect(r.status, q).toBe(301);
      expect(new URL(r.headers.get("location")!, "https://site.test").search, q).toBe("");
    }
    expect((await SELF.fetch("https://site.test/?pagamento=retorno", { redirect: "manual" })).status).toBe(200);
  });
});
