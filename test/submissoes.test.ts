// Envio de textos (Word) para chamadas e a visão dos organizadores, que entram pela mesma área de contas.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { pedirLink } from "../worker/contas";

const ORIGIN = "https://site.test";
let ipN = 10;
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, { ...init, headers: { origin: ORIGIN, "cf-connecting-ip": `5.5.5.${ipN++}`, ...init.headers } });
const entrar = async (email: string) => {
  const token = await pedirLink(env.DB, email, "/conta");
  const r = await api("/conta/entrar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
  await env.DB.prepare("UPDATE contas SET cpf = '52998224725', telefone = '44999990000', instituicao = 'UEM', titulacao = 'mestrado', termos_em = '2026-01-01', nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ?").bind(email, email).run();
  return { cookie: (r.headers.get("set-cookie") ?? "").split(";")[0]! };
};
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const docx = (texto: string) =>
  zipSync({ "word/document.xml": strToU8(`<w:document ${W}><w:body><w:p><w:r><w:t>${texto}</w:t></w:r></w:p></w:body></w:document>`) });
const enviar = (h: { cookie: string }, campos: Record<string, string>, arquivo: Uint8Array | null, nome = "capitulo.docx") => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  if (arquivo) f.set("arquivo", new File([arquivo as Uint8Array<ArrayBuffer>], nome));
  return api("/conta/submissoes", { method: "POST", headers: h, body: f });
};
const agora = new Date().toISOString();
const CAMPOS = { titulo: "Direitos digitais no Brasil", resumo: "Um resumo do capítulo.", coautores: "Beltrano" };

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('pc', 'chamadas-teste', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('po', 'outra-teste', 'texto', '', 'Outra', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('ca', 'pc', 'Chamada aberta', '2099-12-31', 'aberta', ?, ?, ?)").bind(
      JSON.stringify({ organizadores: "Org@Exemplo.com, outro@exemplo.com" }),
      agora,
      agora,
    ),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, created_at, updated_at) VALUES ('ce', 'pc', 'Chamada encerrada', '2000-01-01', 'encerrada', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, created_at, updated_at) VALUES ('cx', 'po', 'Item comum', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', '{\"ativo\":true}', ?)").bind(agora),
  ]);
});

describe("envio de textos para chamadas", () => {
  let id = "";
  it("autor envia o Word numa chamada aberta; o texto vira HTML e o arquivo vai para o depósito", async () => {
    expect((await enviar({ cookie: "" }, { ...CAMPOS, item: "ca" }, docx("Olá"))).status).toBe(401);
    const autora = await entrar("autora@exemplo.com");
    const r = await enviar(autora, { ...CAMPOS, item: "ca" }, docx("Primeiro parágrafo do capítulo"));
    expect(r.status).toBe(200);
    id = (await r.json<{ id: string }>()).id;
    const v = await env.DB.prepare("SELECT v.arquivo, v.html, s.situacao FROM submissoes_versoes v JOIN submissoes s ON s.id = v.submissao_id WHERE s.id = ?").bind(id).first<Record<string, string>>();
    expect(v?.html).toBe('<p data-p="0">Primeiro parágrafo do capítulo</p>');
    expect(v?.situacao).toBe("enviado");
    expect(await env.MEDIA.get(v?.arquivo ?? "")).not.toBeNull();

    const lista = await (await api("/conta/submissoes", { headers: autora })).json<{ titulo: string; chamada: string; situacao: string }[]>();
    expect(lista).toMatchObject([{ titulo: CAMPOS.titulo, chamada: "Chamada aberta", situacao: "enviado" }]);
  });

  it("recusa: chamada encerrada, item que não é chamada, arquivo que não é Word, sem título", async () => {
    const a = await entrar("autora@exemplo.com");
    expect((await enviar(a, { ...CAMPOS, item: "ce" }, docx("x"))).status).toBe(400);
    expect((await enviar(a, { ...CAMPOS, item: "cx" }, docx("x"))).status).toBe(404);
    expect((await enviar(a, { ...CAMPOS, item: "ca" }, strToU8("%PDF-1.4 falso"))).status).toBe(415);
    expect((await enviar(a, { ...CAMPOS, item: "ca" }, null)).status).toBe(400);
    expect((await enviar(a, { ...CAMPOS, titulo: "", item: "ca" }, docx("x"))).status).toBe(400);
  });

  it("organizador (e-mail na chamada) vê os textos dela; outras pessoas não veem nada", async () => {
    const org = await entrar("org@exemplo.com");
    // Estar na chamada não basta: o painel dá o nível de organizador.
    await env.DB.prepare("UPDATE contas SET papel = 'organizador' WHERE email = ?").bind("org@exemplo.com").run();
    const o = await (await api("/conta/organizacao", { headers: org })).json<{ id: string; titulo: string; submissoes: { id: string; autor: string; email: string; titulo: string }[] }[]>();
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ id: "ca", titulo: "Chamada aberta" });
    expect(o[0]!.submissoes).toMatchObject([{ id, email: "autora@exemplo.com", titulo: CAMPOS.titulo }]);

    const det = await api(`/conta/submissoes/${id}`, { headers: org });
    expect(det.status).toBe(200);
    expect(await det.json()).toMatchObject({ titulo: CAMPOS.titulo, html: '<p data-p="0">Primeiro parágrafo do capítulo</p>', papel: "organizador" });
    const arq = await api(`/conta/submissoes/${id}/arquivo`, { headers: org });
    expect(arq.status).toBe(200);
    expect(arq.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(arq.headers.get("content-disposition")).toContain("attachment");

    const estranho = await entrar("curioso@exemplo.com");
    expect(await (await api("/conta/organizacao", { headers: estranho })).json()).toEqual([]);
    expect((await api(`/conta/submissoes/${id}`, { headers: estranho })).status).toBe(404);
    expect((await api(`/conta/submissoes/${id}/arquivo`, { headers: estranho })).status).toBe(404);
  });

  it("os e-mails dos organizadores não aparecem no site público", async () => {
    const txt = await (await api("/paginas/chamadas-teste")).text();
    expect(txt).toContain("Chamada aberta");
    expect(txt).not.toContain("exemplo.com");
  });

  it("apagar a conta leva junto os textos e os arquivos", async () => {
    const a = await entrar("autora@exemplo.com");
    const arquivo = (await env.DB.prepare("SELECT arquivo FROM submissoes_versoes WHERE submissao_id = ?").bind(id).first<{ arquivo: string }>())!.arquivo;
    await api("/conta/apagar", { method: "POST", headers: a });
    expect(await env.DB.prepare("SELECT 1 FROM submissoes WHERE id = ?").bind(id).first()).toBeNull();
    expect(await env.DB.prepare("SELECT 1 FROM submissoes_versoes WHERE submissao_id = ?").bind(id).first()).toBeNull();
    expect(await env.MEDIA.get(arquivo)).toBeNull();
  });
});
