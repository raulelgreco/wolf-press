// Avaliação dos textos: grifos com comentário, decisão do organizador, nova versão do autor e Word comentado.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { strToU8, unzipSync, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { pedirLink } from "../worker/contas";

const ORIGIN = "https://site.test";
let ipN = 10;
const api = (path: string, init: RequestInit & { json?: unknown } = {}) => {
  const { json, ...rest } = init;
  return SELF.fetch(`${ORIGIN}/api${path}`, {
    ...rest,
    headers: { origin: ORIGIN, "cf-connecting-ip": `4.4.4.${ipN++}`, ...(json ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json ? JSON.stringify(json) : rest.body,
  });
};
const entrar = async (email: string) => {
  const token = await pedirLink(env.DB, email, "/conta");
  const r = await api("/conta/entrar", { method: "POST", json: { token } });
  await env.DB.prepare("UPDATE contas SET cpf = '52998224725', telefone = '44999990000', instituicao = 'UEM', titulacao = 'mestrado', termos_em = '2026-01-01', nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ?").bind(email, email).run();
  return { cookie: (r.headers.get("set-cookie") ?? "").split(";")[0]! };
};
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const docx = (...ps: string[]) =>
  zipSync({
    "[Content_Types].xml": strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'),
    "word/document.xml": strToU8(`<w:document ${W}><w:body>${ps.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`),
  });
const enviarArquivo = (h: { cookie: string }, caminho: string, campos: Record<string, string>, arquivo: Uint8Array) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  f.set("arquivo", new File([arquivo as Uint8Array<ArrayBuffer>], "texto.docx"));
  return api(caminho, { method: "POST", headers: h, body: f });
};
const agora = new Date().toISOString();

let autora: { cookie: string };
let org: { cookie: string };
let id = "";
beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('pav', 'chamadas-av', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('cav', 'pav', 'Chamada da avaliação', '2099-12-31', 'av', ?, ?, ?)").bind(
      JSON.stringify({ organizadores: "org.av@exemplo.com" }),
      agora,
      agora,
    ),
  ]);
  autora = await entrar("autora.av@exemplo.com");
  org = await entrar("org.av@exemplo.com");
  // Estar na chamada não basta: o painel dá o nível de organizador.
  await env.DB.prepare("UPDATE contas SET papel = 'organizador' WHERE email = ?").bind("org.av@exemplo.com").run();
  await api("/conta/perfil", { method: "PUT", headers: org, json: { nome: "Maria Organiza" } });
  const r = await enviarArquivo(autora, "/conta/submissoes", { item: "cav", titulo: "Capítulo", resumo: "Resumo" }, docx("Primeiro parágrafo aqui.", "Segundo trecho."));
  id = (await r.json<{ id: string }>()).id;
});

describe("avaliação dos textos", () => {
  it("só o organizador grifa; o trecho tem de bater com o texto", async () => {
    const nota = { p: 0, inicio: 9, fim: 18, trecho: "parágrafo", comentario: "Troque por seção." };
    expect((await api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: autora, json: nota })).status).toBe(404);
    expect((await api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: org, json: { ...nota, trecho: "outra coisa" } })).status).toBe(400);
    const r = await api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: org, json: nota });
    expect(r.status).toBe(200);
    const extra = await (await api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: org, json: { p: 1, inicio: 0, fim: 7, trecho: "Segundo", comentario: "Apagar" } })).json<{ id: string }>();
    expect((await api(`/conta/submissoes/${id}/notas/${extra.id}`, { method: "DELETE", headers: org })).status).toBe(200);

    // Antes da decisão, o autor não vê os grifos (são rascunho do organizador).
    expect(await (await api(`/conta/submissoes/${id}`, { headers: autora })).json()).toMatchObject({ notas: [] });
    const visto = await (await api(`/conta/submissoes/${id}`, { headers: org })).json<{ notas: unknown[] }>();
    expect(visto.notas).toMatchObject([{ p: 0, inicio: 9, fim: 18, trecho: "parágrafo", comentario: "Troque por seção.", autor: "Maria Organiza" }]);
  });

  it("aprovar com modificações: autor vê grifos e parecer, baixa o Word comentado e manda nova versão", async () => {
    expect((await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: autora, json: { decisao: "aprovado", parecer: "" } })).status).toBe(404);
    expect((await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: org, json: { decisao: "talvez", parecer: "" } })).status).toBe(400);
    const d = await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: org, json: { decisao: "aprovado_modificacoes", parecer: "Bom texto; ajuste o trecho grifado." } });
    expect(d.status).toBe(200);
    // Depois da decisão, nada de grifo novo nem segunda decisão nesta versão.
    expect((await api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: org, json: { p: 1, inicio: 0, fim: 7, trecho: "Segundo", comentario: "x" } })).status).toBe(409);
    expect((await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: org, json: { decisao: "aprovado", parecer: "" } })).status).toBe(409);

    const t = await (await api(`/conta/submissoes/${id}`, { headers: autora })).json<{ situacao: string; notas: unknown[]; rodadas: unknown[] }>();
    expect(t.situacao).toBe("aprovado_modificacoes");
    expect(t.notas).toHaveLength(1);
    expect(t.rodadas).toMatchObject([{ numero: 1, decisao: "aprovado_modificacoes", parecer: "Bom texto; ajuste o trecho grifado." }]);

    const w = await api(`/conta/submissoes/${id}/arquivo?versao=1`, { headers: autora });
    const doc = new TextDecoder().decode(unzipSync(new Uint8Array(await w.arrayBuffer()))["word/comments.xml"]);
    expect(doc).toContain("Troque por seção.");
    expect(doc).toContain('w:author="Maria Organiza"');

    const nova = await enviarArquivo(autora, `/conta/submissoes/${id}/versoes`, {}, docx("Primeira seção aqui.", "Segundo trecho."));
    expect(nova.status).toBe(200);
    const t2 = await (await api(`/conta/submissoes/${id}`, { headers: org })).json<{ situacao: string; versao: number; notas: unknown[]; html: string }>();
    expect(t2).toMatchObject({ situacao: "enviado", versao: 2, notas: [] });
    expect(t2.html).toContain("Primeira seção aqui.");
    // Só manda nova versão quando pedida.
    expect((await enviarArquivo(autora, `/conta/submissoes/${id}/versoes`, {}, docx("x"))).status).toBe(409);
  });

  it("aprovar a nova versão encerra; ninguém de fora decide", async () => {
    const estranho = await entrar("curioso.av@exemplo.com");
    expect((await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: estranho, json: { decisao: "recusado", parecer: "" } })).status).toBe(404);
    expect((await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: org, json: { decisao: "aprovado", parecer: "Aprovado." } })).status).toBe(200);
    const t = await (await api(`/conta/submissoes/${id}`, { headers: autora })).json<{ situacao: string; rodadas: { numero: number; decisao: string }[] }>();
    expect(t.situacao).toBe("aprovado");
    expect(t.rodadas.map((r) => [r.numero, r.decisao])).toEqual([
      [2, "aprovado"],
      [1, "aprovado_modificacoes"],
    ]);
  });

  it("apagar a conta leva os grifos junto", async () => {
    await api("/conta/apagar", { method: "POST", headers: autora });
    expect((await env.DB.prepare("SELECT count(*) n FROM submissoes_notas").first<{ n: number }>())?.n).toBe(0);
  });
});
