import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { langDoPais } from "../worker/index";
import { dadosSmtp } from "../worker/config";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "1.1.1.1", ...init.headers },
  });

async function login() {
  const r = await api("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }),
  });
  expect(r.status).toBe(200);
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("painel", () => {
  it("recusa senha errada e área do painel sem sessão", async () => {
    const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@teste.dev", password: "x" }) });
    expect(r.status).toBe(401);
    expect((await api("/admin/posts")).status).toBe(401);
  });

  it("muitas senhas erradas para o mesmo e-mail, de endereços diferentes, travam aquele e-mail por um tempo", async () => {
    const tenta = (n: number, password: string) =>
      api("/auth/login", { method: "POST", headers: { "cf-connecting-ip": `10.0.${Math.floor(n / 250)}.${n % 250}` }, body: JSON.stringify({ email: "admin@teste.dev", password }) });
    await env.DB.prepare("DELETE FROM hits").run(); // erros de outros testes deste arquivo não contam
    for (let n = 0; n < 30; n++) expect((await tenta(n, "errada")).status).toBe(401);
    expect((await tenta(99, "senha-de-teste-123")).status).toBe(429);
    await env.DB.prepare("DELETE FROM hits").run(); // destrava para os próximos testes
  });

  it("recusa gravação vinda de outro site", async () => {
    const cookie = await login();
    const r = await api("/admin/posts", {
      method: "POST",
      headers: { cookie, origin: "https://malicioso.test" },
      body: JSON.stringify({ title: "x", slug: "x" }),
    });
    expect(r.status).toBe(403);
  });

  it("publica matéria e ela aparece no site; rascunho não aparece", async () => {
    const cookie = await login();
    const mk = (slug: string, published: boolean) =>
      api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: slug, slug, published, body: "Oi" }) });
    expect((await mk("publicada", true)).status).toBe(201);
    expect((await mk("rascunho", false)).status).toBe(201);
    expect((await mk("publicada", true)).status).toBe(409);
    const list = (await (await api("/posts")).json()) as { posts: { slug: string }[] };
    expect(list.posts.map((p) => p.slug)).toEqual(["publicada"]);
    expect((await api("/posts/rascunho")).status).toBe(404);
    // busca e mais lidas
    const busca = (await (await api("/posts?q=public")).json()) as { posts: unknown[] };
    expect(busca.posts.length).toBe(1);
    expect(((await (await api("/posts?q=%25")).json()) as { posts: unknown[] }).posts.length).toBe(0);
    await api("/posts/publicada");
    await new Promise((r) => setTimeout(r, 50));
    const lidas = (await (await api("/posts-mais-lidas")).json()) as { slug: string }[];
    expect(lidas.map((p) => p.slug)).toEqual(["publicada"]);
  });

  it("guarda tema e subtema válidos e recusa os que não existem", async () => {
    const cookie = await login();
    const mk = (slug: string, tema: string | null, subtema: string | null) =>
      api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: slug, slug, published: true, tema, subtema }) });
    expect((await mk("com-tema", "filosofia", "etica")).status).toBe(201);
    expect((await mk("so-tema", "tecnologia", null)).status).toBe(201);
    expect((await mk("subtema-de-outro", "filosofia", "ia")).status).toBe(400);
    expect((await mk("tema-falso", "culinaria", null)).status).toBe(400);
    expect((await mk("sem-tema-com-sub", null, "etica")).status).toBe(400);
    const p = (await (await api("/posts/com-tema")).json()) as { tema: string; subtema: string };
    expect([p.tema, p.subtema]).toEqual(["filosofia", "etica"]);
  });

  it("projeto com endereço próprio; endereço repetido é recusado", async () => {
    const cookie = await login();
    const mk = (slug: string) =>
      api("/admin/items/projeto", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "P " + slug, slug }) });
    expect((await mk("meu-projeto")).status).toBe(201);
    expect((await mk("meu-projeto")).status).toBe(409);
    expect((await mk("Com Espaço")).status).toBe(400);
    const lista = (await (await api("/items/projeto")).json()) as { slug: string }[];
    expect(lista.map((x) => x.slug)).toContain("meu-projeto");
  });

  it("valida item: link precisa ser https", async () => {
    const cookie = await login();
    const bad = await api("/admin/items/palestra", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({ title: "Palestra", url: "javascript:alert(1)" }),
    });
    expect(bad.status).toBe(400);
    const ok = await api("/admin/items/palestra", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({ title: "Palestra", url: "https://exemplo.com" }),
    });
    expect(ok.status).toBe(201);
    expect(((await (await api("/items/palestra")).json()) as unknown[]).length).toBe(1);
    expect((await api("/items/forum")).status).toBe(404);
  });

  it("resumo do painel: publicadas recentes e últimos rascunhos", async () => {
    const cookie = await login();
    const mk = (slug: string, published: boolean) =>
      api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: slug, slug, published, body: "Oi" }) });
    await mk("recente-1", true);
    await mk("rascunho-1", false);
    const r = (await (await api("/admin/resumo", { headers: { cookie } })).json()) as { recentes: { slug: string }[]; rascunhos: { id: string; title: string }[] };
    expect(r.recentes.map((p) => p.slug)).toContain("recente-1");
    expect(r.recentes.map((p) => p.slug)).not.toContain("rascunho-1");
    expect(r.rascunhos[0]?.title).toBe("rascunho-1");
  });

  it("auth/me: e-mail só para quem está logado", async () => {
    expect(await (await api("/auth/me")).json()).toEqual({ admin: false });
    const cookie = await login();
    expect(await (await api("/auth/me", { headers: { cookie } })).json()).toEqual({ admin: true, papel: "admin", email: "admin@teste.dev" });
  });

  it("edição rápida: trocar só o título mantém a matéria agendada", async () => {
    const cookie = await login();
    const quando = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const r = await api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "agendada", slug: "agendada-rapida", published: true, publishedAt: quando, body: "Oi" }) });
    const { id } = (await r.json()) as { id: string };
    const antes = (await (await api(`/admin/posts/${id}`, { headers: { cookie } })).json()) as Record<string, unknown>;
    const put = await api(`/admin/posts/${id}`, { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...antes, title: "agendada nova" }) });
    expect(put.status).toBe(200);
    const depois = (await (await api(`/admin/posts/${id}`, { headers: { cookie } })).json()) as { title: string; published: boolean; publishedAt: string };
    expect(depois.title).toBe("agendada nova");
    expect(depois.published).toBe(true);
    expect(depois.publishedAt).toBe(antes.publishedAt);
    expect((await api("/posts/agendada-rapida")).status).toBe(404);
  });

  it("recusa arquivo que não é imagem", async () => {
    const cookie = await login();
    const r = await SELF.fetch(`${ORIGIN}/api/admin/media`, {
      method: "POST",
      headers: { cookie, origin: ORIGIN },
      body: "<svg onload=alert(1)></svg>",
    });
    expect(r.status).toBe(415);
  });
});

describe("contato", () => {
  it("guarda mensagem válida e recusa inválida", async () => {
    const ok = await api("/contact", { method: "POST", body: JSON.stringify({ name: "Ana", email: "ana@x.com", subject: "palestra", body: "Gostaria de um convite." }) });
    expect(ok.status).toBe(201);
    const semAssunto = await api("/contact", { method: "POST", body: JSON.stringify({ name: "Ana", email: "ana@x.com", body: "Gostaria de um convite." }) });
    expect(semAssunto.status).toBe(400);
    const bad = await api("/contact", { method: "POST", body: JSON.stringify({ name: "A", email: "nao", body: "" }) });
    expect(bad.status).toBe(400);
  });
});

describe("idioma pelo país", () => {
  it("Brasil e Portugal → pt; Itália → it; México → es; Japão → en; desconhecido → nada", () => {
    expect(langDoPais("BR")).toBe("pt");
    expect(langDoPais("PT")).toBe("pt");
    expect(langDoPais("IT")).toBe("it");
    expect(langDoPais("MX")).toBe("es");
    expect(langDoPais("JP")).toBe("en");
    expect(langDoPais("XX")).toBeNull();
    expect(langDoPais(undefined)).toBeNull();
  });
});

describe("estatísticas e curtidas", () => {
  it("escala das curtidas: 1→5, sempre crescente, e 0 fica 0", async () => {
    const { curtidasPublicas } = await import("../worker/estatisticas");
    expect([0, 1, 2, 10].map(curtidasPublicas)).toEqual([0, 5, 8, 26]);
    for (let n = 1; n < 500; n++) expect(curtidasPublicas(n + 1)).toBeGreaterThan(curtidasPublicas(n));
  });

  it("origem, caminho e aparelho", async () => {
    const { origemDe, caminhoValido, aparelhoDe } = await import("../worker/estatisticas");
    expect(origemDe("https://www.google.com.br/", "site.test")).toBe("Google");
    expect(origemDe("https://lnkd.in/abc", "site.test")).toBe("LinkedIn");
    expect(origemDe("https://site.test/sobre", "site.test")).toBe("Direto");
    expect(origemDe("lixo", "site.test")).toBe("Direto");
    expect(origemDe("https://blog.exemplo.com/x", "site.test")).toBe("blog.exemplo.com");
    expect(caminhoValido("/materias/x/?a=1#b")).toBe("/materias/x");
    expect(caminhoValido("/admin")).toBeNull();
    expect(caminhoValido("/api/posts")).toBeNull();
    expect(caminhoValido("https://outro.test/")).toBeNull();
    expect(aparelhoDe("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile")).toBe("celular");
  });

  it("curte uma vez por dia, conta visita e o painel vê os números reais", async () => {
    const cookie = await login();
    await api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "Curtível", slug: "curtivel", published: true, body: "Oi" }) });
    const ua = { "user-agent": "Mozilla/5.0 (Macintosh) Chrome/150" };
    const c1 = await api("/posts/curtivel/curtir", { method: "POST", headers: ua });
    expect(await c1.json()).toEqual({ curtidas: 5 });
    expect((await api("/posts/curtivel/curtir", { method: "POST", headers: ua })).status).toBe(429);
    expect((await api("/posts/curtivel/compartilhar", { method: "POST", headers: ua })).status).toBe(200);
    expect(((await (await api("/posts/curtivel")).json()) as { curtidas: number }).curtidas).toBe(5);
    // robô não conta; pessoa conta
    await api("/visita", { method: "POST", headers: { "user-agent": "Googlebot/2.1" }, body: JSON.stringify({ caminho: "/", nova: true }) });
    const v = await api("/visita", { method: "POST", headers: ua, body: JSON.stringify({ caminho: "/materias/curtivel", nova: true, ref: "https://www.linkedin.com/feed/" }) });
    expect(v.status).toBe(204);
    const s = (await (await api("/admin/estatisticas?dias=7", { headers: { cookie } })).json()) as {
      paginas: { nome: string; paginas: number }[];
      origens: { nome: string }[];
      materias: { slug: string; curtidas: number; compartilhamentos: number }[];
    };
    expect(s.paginas).toEqual([{ nome: "/materias/curtivel", paginas: 1 }]);
    expect(s.origens.map((o) => o.nome)).toEqual(["LinkedIn"]);
    expect(s.materias.find((m) => m.slug === "curtivel")).toMatchObject({ curtidas: 1, compartilhamentos: 1 });
    expect((await api("/admin/estatisticas")).status).toBe(401);
  });
});

describe("autores", () => {
  type P = { autor: { id: string; nome: string; foto: string | null } };
  const mkPost = (cookie: string, slug: string, authorId: string | null = null) =>
    api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: slug, slug, published: true, body: "Oi", authorId }) });

  it("autores: matéria sem autor mostra o padrão", async () => {
    const cookie = await login();
    expect((await mkPost(cookie, "sem-autor")).status).toBe(201);
    const p = (await (await api("/posts/sem-autor")).json()) as P;
    expect(p.autor.nome).toBe("Redação");
  });

  it("autores: escolher autor e excluir volta ao padrão", async () => {
    const cookie = await login();
    const r = await api("/admin/authors", { method: "POST", headers: { cookie }, body: JSON.stringify({ name: "Ana" }) });
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: string };
    expect((await mkPost(cookie, "da-ana", id)).status).toBe(201);
    expect(((await (await api("/posts/da-ana")).json()) as P).autor.nome).toBe("Ana");
    const lista = (await (await api("/admin/authors", { headers: { cookie } })).json()) as { name: string; posts: number }[];
    expect(lista.find((a) => a.name === "Ana")?.posts).toBe(1);
    expect((await api(`/admin/authors/${id}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);
    expect(((await (await api("/posts/da-ana")).json()) as P).autor.nome).toBe("Redação");
  });

  it("autores: não exclui o padrão", async () => {
    const cookie = await login();
    const lista = (await (await api("/admin/authors", { headers: { cookie } })).json()) as { id: string; padrao: boolean }[];
    const padrao = lista.find((a) => a.padrao);
    expect(padrao).toBeTruthy();
    expect((await api(`/admin/authors/${padrao?.id}`, { method: "DELETE", headers: { cookie } })).status).toBe(409);
  });

  it("autores: matéria que ficou com autor excluído (vinda da lixeira) ainda salva e mostra o padrão", async () => {
    const cookie = await login();
    const r = await api("/admin/authors", { method: "POST", headers: { cookie }, body: JSON.stringify({ name: "Caio" }) });
    const { id: autor } = (await r.json()) as { id: string };
    const p = await mkPost(cookie, "do-caio", autor);
    const { id } = (await p.json()) as { id: string };
    await env.DB.prepare("DELETE FROM authors WHERE id = ?").bind(autor).run(); // como se a matéria estivesse na lixeira quando o autor saiu
    const salvar = await api(`/admin/posts/${id}`, { method: "PUT", headers: { cookie }, body: JSON.stringify({ title: "do caio", slug: "do-caio", published: true, body: "Oi", authorId: autor }) });
    expect(salvar.status).toBe(200);
    expect(((await (await api("/posts/do-caio")).json()) as P).autor.nome).toBe("Redação");
  });

  it("autores: aceita até 12 links (os do site vêm para o autor padrão)", async () => {
    const cookie = await login();
    const links = Array.from({ length: 12 }, (_, i) => ({ label: `L${i}`, url: `https://exemplo.com/${i}` }));
    expect((await api("/admin/authors", { method: "POST", headers: { cookie }, body: JSON.stringify({ name: "Muitos", links }) })).status).toBe(201);
  });

  it("autores: autor inexistente na matéria é recusado", async () => {
    const cookie = await login();
    expect((await mkPost(cookie, "autor-falso", crypto.randomUUID())).status).toBe(400);
  });
});

describe("e-mail", () => {
  it("e-mail: campo vazio usa a variável, preenchido usa o painel", () => {
    const d = dadosSmtp(env, { smtpHost: "", smtpUser: "x@y.com", avisoPara: "" });
    expect(d.host).toBe(env.SMTP_HOST);
    expect(d.user).toBe("x@y.com");
    expect(d.para).toBe(env.ADMIN_EMAIL);
    expect(dadosSmtp(env, { smtpHost: "smtp.outro.com", smtpUser: "", avisoPara: "avisos@outro.com" })).toMatchObject({
      host: "smtp.outro.com",
      user: env.SMTP_USER,
      para: "avisos@outro.com",
    });
  });

  it("e-mail: servidor trocado no painel nunca recebe a senha secreta", () => {
    expect(dadosSmtp({ ...env, SMTP_PASS: "segredo" }, { smtpHost: "smtp.de-outro.com", smtpUser: "", avisoPara: "" }).pass).toBeUndefined();
    expect(dadosSmtp({ ...env, SMTP_PASS: "segredo" }, { smtpHost: "", smtpUser: "", avisoPara: "" }).pass).toBe("segredo");
  });

  it("e-mail: a configuração de e-mail não vai ao público", async () => {
    const site = (await (await api("/site")).json()) as { config: Record<string, unknown> };
    expect(site.config.email).toBeUndefined();
  });
});

describe("categorias", () => {
  type Cat = { chave: string; nomes: Record<string, string>; cor: string; subtemas: { chave: string; nomes: Record<string, string> }[] };
  const nomes = (pt: string) => ({ pt, en: "", it: "", es: "" });
  const salvar = (cookie: string, lista: unknown) =>
    api("/admin/config/categorias", { method: "PUT", headers: { cookie }, body: JSON.stringify({ lista }) });
  const atuais = async (cookie: string) =>
    ((await (await api("/admin/config", { headers: { cookie } })).json()) as { categorias: { lista: Cat[] } }).categorias.lista;

  it("o site já vem com as categorias de hoje (filosofia e tecnologia)", async () => {
    const lista = await atuais(await login());
    expect(lista.map((c) => [c.chave, c.cor])).toEqual([["filosofia", "terra"], ["tecnologia", "mar"]]);
    expect(lista[0]!.subtemas.find((s) => s.chave === "etica")?.nomes.en).toBe("Ethics");
  });

  it("categoria nova vale para as matérias; chave inventada continua recusada", async () => {
    const cookie = await login();
    const lista = await atuais(cookie);
    const nova = { chave: "historia", nomes: nomes("História"), cor: "lima", subtemas: [{ chave: "antiga", nomes: nomes("Antiga") }] };
    expect((await salvar(cookie, [...lista, nova])).status).toBe(200);
    const mk = (slug: string, tema: string, subtema: string | null) =>
      api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: slug, slug, tema, subtema }) });
    expect((await mk("cat-nova", "historia", "antiga")).status).toBe(201);
    expect((await mk("cat-inventada", "inventada", null)).status).toBe(400);
    expect((await salvar(cookie, lista)).status).toBe(409); // "historia/antiga" agora está em uso
  });

  it("não apaga subcategoria em uso", async () => {
    const cookie = await login();
    await api("/admin/posts", { method: "POST", headers: { cookie }, body: JSON.stringify({ title: "usa-etica", slug: "usa-etica", tema: "filosofia", subtema: "etica" }) });
    const lista = await atuais(cookie);
    const sem = lista.map((c) => (c.chave === "filosofia" ? { ...c, subtemas: c.subtemas.filter((s) => s.chave !== "etica") } : c));
    const r = await salvar(cookie, sem);
    expect(r.status).toBe(409);
    expect(((await r.json()) as { campos: { emUso: number } }).campos.emUso).toBeGreaterThan(0);
    expect((await atuais(cookie))[0]!.subtemas.some((s) => s.chave === "etica")).toBe(true);
  });

  it("recusa chave repetida, chave com maiúscula e nome vazio", async () => {
    const cookie = await login();
    const lista = await atuais(cookie);
    expect((await salvar(cookie, [...lista, { ...lista[0]! }])).status).toBe(400);
    expect((await salvar(cookie, [...lista, { chave: "Arte", nomes: nomes("Arte"), cor: "lima", subtemas: [] }])).status).toBe(400);
    expect((await salvar(cookie, [...lista, { chave: "arte", nomes: nomes(""), cor: "lima", subtemas: [] }])).status).toBe(400);
  });
});

describe("mídia: arquivos para baixar", () => {
  const enviar = (cookie: string, nome: string, corpo: BodyInit, extra: Record<string, string> = {}) =>
    SELF.fetch(`${ORIGIN}/api/admin/media`, { method: "POST", headers: { cookie, origin: ORIGIN, "x-nome": encodeURIComponent(nome), ...extra }, body: corpo });
  const bytes = (...partes: (string | number[])[]) => new Uint8Array(partes.flatMap((p) => (typeof p === "string" ? [...new TextEncoder().encode(p)] : p)));

  it("aceita PDF, Word, planilha e texto verdadeiros e entrega sempre como download", async () => {
    const cookie = await login();
    const pdf = await enviar(cookie, "Plano de aula 1º bimestre.pdf", bytes("%PDF-1.7\n", "conteúdo"));
    expect(pdf.status).toBe(201);
    const { id } = (await pdf.json()) as { id: string };
    const g = await SELF.fetch(`${ORIGIN}/api/media/${id}`);
    expect(g.headers.get("content-type")).toBe("application/pdf");
    expect(g.headers.get("content-disposition")).toMatch(/^attachment; filename="Plano de aula 1. bimestre\.pdf"; filename\*=UTF-8''Plano%20de%20aula%201%C2%BA%20bimestre\.pdf$/);
    expect(g.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await enviar(cookie, "notas.xlsx", bytes([0x50, 0x4b, 3, 4], "resto"))).status).toBe(201);
    expect((await enviar(cookie, "antigo.doc", bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], "resto"))).status).toBe(201);
    expect((await enviar(cookie, "lista.csv", "nome;nota\nAna;10\n")).status).toBe(201);
    expect((await enviar(cookie, "aula.mp3", bytes("ID3", [3, 0, 0]))).status).toBe(201);
    const lista = (await (await api("/admin/media", { headers: { cookie } })).json()) as { mime: string; name: string }[];
    expect(lista.find((m) => m.name.endsWith(".xlsx"))?.mime).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("recusa conteúdo que não bate com a extensão, tipos perigosos e arquivo grande", async () => {
    const cookie = await login();
    expect((await enviar(cookie, "falso.pdf", "<html><script>alert(1)</script></html>")).status).toBe(400);
    expect((await enviar(cookie, "falso.docx", "%PDF-1.4")).status).toBe(400);
    expect((await enviar(cookie, "texto.txt", bytes("abc", [0], "def"))).status).toBe(400);
    expect((await enviar(cookie, "desenho.svg", "<svg onload=alert(1)></svg>")).status).toBe(415);
    expect((await enviar(cookie, "pagina.html", "<html></html>")).status).toBe(415);
    expect((await enviar(cookie, "programa.exe", bytes("MZ", [0, 0]))).status).toBe(415);
    expect((await enviar(cookie, "grande.pdf", "%PDF-", { "content-length": String(26 * 1024 * 1024) })).status).toBe(413);
  });
});
