import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { importKek, seal } from "../worker/aead";
import { aceitar, pendentes, traduzir } from "../worker/traducao";

// Provedor falso no formato da Anthropic: devolve o JSON recebido com "[EN]" na frente de cada valor.
const falso = (async (_url: string, init: RequestInit) => {
  const pedido = JSON.parse(String(init.body)) as { messages: { content: string }[] };
  const fonte = JSON.parse(pedido.messages[0]!.content.replace(/^[^{]*/, "")) as Record<string, string>;
  const out = Object.fromEntries(Object.entries(fonte).map(([k, v]) => [k, `[EN] ${v}`]));
  return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(out) }] }));
}) as typeof fetch;

describe("tradução automática", () => {
  it("traduz uma matéria e o site mostra a versão em inglês; o português continua igual", async () => {
    await env.DB.prepare(
      "INSERT INTO posts (id, slug, title, excerpt, body, published, published_at, created_at, updated_at) VALUES ('p1','ola','Olá mundo','Resumo','Veja [o site](https://exemplo.com).',1,'2026-01-01T00:00:00Z','x','x')",
    ).run();
    const kek = await importKek(env.KEK);
    const sealed = await seal(kek, new TextEncoder().encode("chave-falsa-123"), "ai_key:k1");
    await env.DB.prepare("INSERT INTO ai_keys VALUES ('k1','anthropic','claude-opus-5-5',?, '-123','x')").bind(sealed).run();

    expect((await pendentes(env.DB, 100)).some((p) => p.ref === "p1" && p.lang === "en")).toBe(true);
    expect(await traduzir(env, "post", "p1", "en", falso)).toBe("ok");

    const en = (await (await SELF.fetch("https://site.test/api/posts/ola?lang=en")).json()) as { title: string; body: string };
    expect(en.title).toBe("[EN] Olá mundo");
    expect(en.body).toContain("(https://exemplo.com)");
    const pt = (await (await SELF.fetch("https://site.test/api/posts/ola")).json()) as { title: string };
    expect(pt.title).toBe("Olá mundo");
    // italiano ainda não traduzido → mostra o português
    const it_ = (await (await SELF.fetch("https://site.test/api/posts/ola?lang=it")).json()) as { title: string };
    expect(it_.title).toBe("Olá mundo");
  });

  it("idioma desligado: o cron não traduz para ele", async () => {
    await env.DB.prepare(
      "INSERT INTO posts (id, slug, title, excerpt, body, published, published_at, created_at, updated_at) VALUES ('p9','so-en','Só inglês','','Texto',1,'2026-01-01T00:00:00Z','x','x')",
    ).run();
    await env.DB.prepare("UPDATE config SET data = '{\"ativos\":[\"en\"]}' WHERE key = 'idiomas'").run();
    const p = (await pendentes(env.DB, 1000)).filter((x) => x.ref === "p9");
    expect(p.map((x) => x.lang)).toEqual(["en"]);
    expect(await traduzir(env, "post", "p9", "it", falso)).toBe("desligado");
    await env.DB.prepare("UPDATE config SET data = '{\"ativos\":[\"en\",\"it\",\"es\"]}' WHERE key = 'idiomas'").run();
  });

  it("recusa resposta que muda link, perde campo ou vem fora do formato", () => {
    const fonte = { title: "Oi", body: "[a](https://x.com)" };
    expect(aceitar('{"title":"Hi","body":"[a](https://y.com)"}', fonte)).toBeNull();
    expect(aceitar('{"title":"Hi"}', fonte)).toBeNull();
    expect(aceitar("não é json", fonte)).toBeNull();
    expect(aceitar('{"title":"Hi","body":"[a](https://x.com)"}', fonte)).toEqual({ title: "Hi", body: "[a](https://x.com)" });
  });
});

describe("resumo feito por IA", () => {
  it("gera o resumo da matéria, mostra no site e recusa resposta estranha", async () => {
    const { gerarResumo, limparResumo } = await import("../worker/resumo");
    await env.DB.prepare(
      "INSERT INTO posts (id, slug, title, excerpt, body, published, published_at, created_at, updated_at) VALUES ('r1','resumo','Ética e IA','x','Texto longo sobre ética.',1,'2026-01-01T00:00:00Z','x','x')",
    ).run();
    const kek = await importKek(env.KEK);
    const sealed = await seal(kek, new TextEncoder().encode("chave-falsa-456"), "ai_key:k2");
    await env.DB.prepare("INSERT INTO ai_keys VALUES ('k2','anthropic','claude-opus-5-5',?, '-456','x')").bind(sealed).run();
    const resumo = "Uma matéria sobre ética e inteligência artificial. Vale pela clareza dos exemplos.";
    const ia = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: `"${resumo}"` }] }))) as typeof fetch;
    expect(await gerarResumo(env, "r1", ia)).toBe("ok");
    const p = (await (await SELF.fetch("https://site.test/api/posts?limit=50")).json()) as { posts: { slug: string; resumoIa: string }[] };
    expect(p.posts.find((x) => x.slug === "resumo")?.resumoIa).toBe(resumo);
    expect(limparResumo("curto")).toBeNull();
    expect(limparResumo(`{ "resumo": "A matéria discute a diferença entre novidade e progresso." }`)).toBe("A matéria discute a diferença entre novidade e progresso.");
    expect(limparResumo(`{ "x": 1 }`)).toBeNull();
    expect(limparResumo(`[{"resumo": "A matéria discute a diferença entre novidade e progresso."}]`)).toBe("A matéria discute a diferença entre novidade e progresso.");
    expect(limparResumo("Veja [isto](https://mal.com) agora mesmo, é ótimo demais.")).toBeNull();
  });
});

describe("chave que não abre", () => {
  it("pula a chave com defeito e usa a próxima, sem travar", async () => {
    await env.DB.prepare(
      "INSERT INTO posts (id, slug, title, excerpt, body, published, published_at, created_at, updated_at) VALUES ('q1','chave-ruim','Chave','R','Texto.',1,'2026-01-01T00:00:00Z','x','x')",
    ).run();
    // a primeira chave (mais antiga) está corrompida; a segunda é boa
    await env.DB.prepare("INSERT INTO ai_keys VALUES ('ruim','anthropic','claude-opus-5-5','v1.AAAA.AAAA','-000','0')").run();
    const kek = await importKek(env.KEK);
    const boa = await seal(kek, new TextEncoder().encode("chave-boa-789"), "ai_key:boa");
    await env.DB.prepare("INSERT INTO ai_keys VALUES ('boa','anthropic','claude-opus-5-5',?, '-789','1')").bind(boa).run();
    expect(await traduzir(env, "post", "q1", "en", falso)).toBe("ok");
  });
});
