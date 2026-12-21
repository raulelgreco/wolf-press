import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { pedirLink } from "../worker/contas";
import { docxParaHtml } from "../worker/docx";
import { montarLivro } from "../worker/livro";

const ler = (z: Uint8Array, nome: string) => new TextDecoder().decode(unzipSync(z)[nome]);

describe("livro final em Word", () => {
  const livro = () =>
    montarLivro({
      titulo: "Direito Digital & Sociedade",
      subtitulo: "Coletânea",
      organizadores: "Maria Org e João Org",
      nota: "Primeira linha da nota.\nSegunda linha.",
      prefacio: "",
      capitulos: [
        {
          titulo: "Capítulo Um",
          autores: "Ana Autora",
          html: '<h2 data-p="0">Introdução</h2><p data-p="1">Texto <strong>forte</strong> e <em>leve</em><sup>[1]</sup>.</p><ul><li data-p="2">item</li></ul><table><tr><td><p data-p="3">A</p></td></tr></table><ol class="notas"><li data-p="4">Nota do um.</li></ol>',
        },
        { titulo: "Capítulo Dois", autores: "Beto Autor", html: '<p data-p="0">Outro texto<sup>[1]</sup> &amp; fim.</p><ol class="notas"><li data-p="1">Nota do dois.</li></ol>' },
      ],
    });

  it("é um Word completo e com todas as partes ligadas", () => {
    const z = unzipSync(livro());
    for (const p of ["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/styles.xml", "word/numbering.xml", "word/footnotes.xml", "word/settings.xml", "word/_rels/document.xml.rels"]) expect(z[p], p).toBeDefined();
    const rels = ler(livro(), "word/_rels/document.xml.rels");
    for (const t of ["styles.xml", "numbering.xml", "footnotes.xml", "settings.xml"]) expect(rels).toContain(`Target="${t}"`);
    expect(ler(livro(), "word/settings.xml")).toContain("<w:updateFields"); // sumário atualiza ao abrir
  });

  it("folha de rosto, sumário, nota, prefácio marcado para preencher, capítulos com autores e notas renumeradas", () => {
    const html = docxParaHtml(livro());
    const ordem = ["Direito Digital &amp; Sociedade", "Maria Org e João Org", "Nota dos organizadores", "Primeira linha da nota.", "Prefácio", "[Escreva aqui o prefácio]", "Capítulo Um", "Ana Autora", "Introdução", "Capítulo Dois", "Beto Autor"];
    let pos = -1;
    for (const t of ordem) {
      const i = html.indexOf(t, pos + 1);
      expect(i, t).toBeGreaterThan(pos);
      pos = i;
    }
    expect(html).toContain('<h2 data-p="');
    expect(html).toContain(">Capítulo Um</h2>");
    expect(html).toContain(">Introdução</h3>"); // título de dentro do capítulo desce um nível
    expect(html).toContain("<strong>forte</strong>");
    expect(html).toContain("<em>leve</em><sup>[1]</sup>");
    expect(html).toContain("Outro texto<sup>[2]</sup> &amp; fim.");
    expect(html).toMatch(/<ol class="notas"><li data-p="\d+"> ?Nota do um\.<\/li><li data-p="\d+"> ?Nota do dois\.<\/li><\/ol>$/);
    expect(html).toContain("<ul><li");
    expect(html).toContain("<table>");
    const doc = ler(livro(), "word/document.xml");
    expect(doc.match(/<w:br w:type="page"\/>/g)!.length).toBeGreaterThanOrEqual(4);
    expect(doc).toContain('TOC \\o "1-1" \\h');
  });
});

describe("organizador gera o livro da chamada", () => {
  const ORIGIN = "https://site.test";
  let ip = 10;
  const entrar = async (email: string) => {
    const token = await pedirLink(env.DB, email, "/conta");
    const r = await SELF.fetch(`${ORIGIN}/api/conta/entrar`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": `4.4.4.${ip++}` }, body: JSON.stringify({ token }) });
    await env.DB.prepare("UPDATE contas SET cpf = '52998224725', telefone = '44999990000', instituicao = 'UEM', titulacao = 'mestrado', termos_em = '2026-01-01', nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ?").bind(email, email).run();
    return (r.headers.get("set-cookie") ?? "").split(";")[0]!;
  };
  const gerar = (cookie: string, dados: unknown, arquivo?: Uint8Array) => {
    const f = new FormData();
    f.set("dados", JSON.stringify(dados));
    if (arquivo) f.set("arquivo", new File([arquivo as Uint8Array<ArrayBuffer>], "nosso.docx"));
    return SELF.fetch(`${ORIGIN}/api/conta/organizacao/clv/livro`, { method: "POST", headers: { origin: ORIGIN, cookie, "cf-connecting-ip": `4.4.4.${ip++}` }, body: f });
  };
  const agora = new Date().toISOString();
  const word = (t: string) => montarLivro({ titulo: t, subtitulo: "", organizadores: "", nota: "x", prefacio: "x", capitulos: [] });
  let org = "";
  let autora = "";
  const dados = { ordem: ["s-pago", "organizadores", "s-livre"], subtitulo: "Coletânea", organizadores: "Maria Org", nota: "Nossa nota.", prefacio: "", tituloOrganizadores: "Artigo dos organizadores", autoresOrganizadores: "Maria Org" };

  it("só o organizador, só aprovados e pagos, na ordem pedida", async () => {
    await env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', '{\"ativo\":true}', ?)").bind(agora).run();
    org = await entrar("org.lv@exemplo.com");
    // Estar na chamada não basta: o painel dá o nível de organizador.
    await env.DB.prepare("UPDATE contas SET papel = 'organizador' WHERE email = ?").bind("org.lv@exemplo.com").run();
    autora = await entrar("autora.lv@exemplo.com");
    const conta = (await env.DB.prepare("SELECT id FROM contas WHERE email = 'autora.lv@exemplo.com'").first<{ id: string }>())!.id;
    const sub = (id: string, titulo: string, situacao: string, html: string) => [
      env.DB.prepare("INSERT INTO submissoes (id, item_id, conta_id, titulo, resumo, coautores, situacao, created_at, updated_at) VALUES (?, 'clv', ?, ?, 'r', 'Coautor Um', ?, ?, ?)").bind(id, conta, titulo, situacao, agora, agora),
      env.DB.prepare("INSERT INTO submissoes_versoes (id, submissao_id, numero, arquivo, nome, bytes, html, created_at) VALUES (?, ?, 1, 'x', 'x.docx', 1, ?, ?)").bind(`${id}-v1`, id, html, agora),
    ];
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('plv', 'chamadas-lv', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
      env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('clv', 'plv', 'Livro da Chamada', '2099-12-31', 'livro', ?, ?, ?)").bind(JSON.stringify({ organizadores: "org.lv@exemplo.com", cobranca: { valor: 100, inclusos: 1, adicional: 0 } }), agora, agora),
      ...sub("s-pago", "Texto Pago", "aprovado", '<p data-p="0">Conteúdo pago.</p>'),
      ...sub("s-livre", "Texto Sem Pagar", "aprovado", '<p data-p="0">Conteúdo sem pagar.</p>'),
      ...sub("s-espera", "Texto Esperando", "enviado", '<p data-p="0">Conteúdo esperando.</p>'),
      env.DB.prepare("INSERT INTO pedidos (id, submissao_id, conta_id, valor, endereco, status, created_at, updated_at) VALUES ('pd-lv', 's-pago', ?, 100, '{}', 'pago', ?, ?)").bind(conta, agora, agora),
    ]);
    expect((await gerar(autora, dados)).status).toBe(404);
    expect((await gerar(org, dados)).status).toBe(400); // s-livre ainda não pagou
    expect((await gerar(org, { ...dados, ordem: ["s-espera"] })).status).toBe(400);
    const lista = await (await SELF.fetch(`${ORIGIN}/api/conta/organizacao`, { headers: { cookie: org } })).json<{ submissoes: { id: string; noLivro: boolean }[] }[]>();
    expect(Object.fromEntries(lista[0]!.submissoes.map((s) => [s.id, s.noLivro]))).toEqual({ "s-pago": true, "s-livre": false, "s-espera": false });
    await env.DB.prepare("INSERT INTO pedidos (id, submissao_id, conta_id, valor, endereco, status, created_at, updated_at) VALUES ('pd-lv2', 's-livre', ?, 100, '{}', 'pago', ?, ?)").bind(conta, agora, agora).run();
    expect((await gerar(org, dados)).status).toBe(400); // "organizadores" na ordem pede o arquivo
    const r = await gerar(org, dados, word("Nosso Artigo"));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("wordprocessingml");
    expect(r.headers.get("content-disposition")).toContain("attachment");
    const html = docxParaHtml(new Uint8Array(await r.arrayBuffer()));
    const ordem = ["Livro da Chamada", "Coletânea", "Maria Org", "Nossa nota.", "Texto Pago", "autora.lv@exemplo.com, Coautor Um", "Conteúdo pago.", "Artigo dos organizadores", "Nosso Artigo", "Texto Sem Pagar"];
    let pos = -1;
    for (const t of ordem) {
      const i = html.indexOf(t, pos + 1);
      expect(i, t).toBeGreaterThan(pos);
      pos = i;
    }
    expect(html).not.toContain("Conteúdo esperando.");
  });
});
