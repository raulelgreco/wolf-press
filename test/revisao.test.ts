// Revisão igual à do Word: sugestões de troca, respostas, aceitar/recusar e nova versão gerada sozinha.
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
    env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('prv', 'chamadas-rv', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('crv', 'prv', 'Chamada da revisão', '2099-12-31', 'rv', ?, ?, ?)").bind(JSON.stringify({ organizadores: "org.rv@exemplo.com" }), agora, agora),
  ]);
  autora = await entrar("autora.rv@exemplo.com");
  org = await entrar("org.rv@exemplo.com");
  await env.DB.prepare("UPDATE contas SET papel = 'organizador' WHERE email = ?").bind("org.rv@exemplo.com").run();
  await api("/conta/perfil", { method: "PUT", headers: org, json: { nome: "Ana Revisora" } });
  const r = await enviarArquivo(autora, "/conta/submissoes", { item: "crv", titulo: "Capítulo", resumo: "Resumo" }, docx("O gato preto dorme.", "Texto final."));
  id = (await r.json<{ id: string }>()).id;
});

type NotaV = { id: string; tipo: string; sugestao: string; estado: string; respostas: { autor: string; texto: string; papel: string }[] };
const ver = async (h: { cookie: string }) => (await api(`/conta/submissoes/${id}`, { headers: h })).json<{ notas: NotaV[]; versao: number; html: string; situacao: string }>();
const nota = (json: unknown) => api(`/conta/submissoes/${id}/notas`, { method: "POST", headers: org, json });

describe("revisão igual à do Word", () => {
  const ids: Record<string, string> = {};
  it("organizador sugere troca, exclusão e inclusão (com ou sem comentário) e o trecho é conferido", async () => {
    // troca: "preto" -> "branco"
    let r = await nota({ tipo: "troca", p: 0, inicio: 7, fim: 12, trecho: "preto", sugestao: "branco", comentario: "" });
    expect(r.status).toBe(200);
    ids.troca = (await r.json<{ id: string }>()).id;
    // exclusão: " final"
    r = await nota({ tipo: "troca", p: 1, inicio: 5, fim: 11, trecho: " final", sugestao: "", comentario: "Sobra." });
    ids.exclui = (await r.json<{ id: string }>()).id;
    // inclusão no fim do parágrafo 0, antes do ponto
    r = await nota({ tipo: "troca", p: 0, inicio: 18, fim: 18, trecho: "", sugestao: " bem", comentario: "" });
    expect(r.status).toBe(200);
    ids.inclui = (await r.json<{ id: string }>()).id;
    // comentário simples continua igual
    r = await nota({ p: 0, inicio: 2, fim: 6, trecho: "gato", comentario: "Bicho certo?" });
    ids.coment = (await r.json<{ id: string }>()).id;
    // sugestão vazia que não muda nada é recusada; comentário sem texto também
    expect((await nota({ tipo: "troca", p: 0, inicio: 2, fim: 6, trecho: "gato", sugestao: "gato", comentario: "" })).status).toBe(400);
    expect((await nota({ p: 0, inicio: 2, fim: 6, trecho: "gato", comentario: "" })).status).toBe(400);
    expect((await nota({ tipo: "troca", p: 0, inicio: 2, fim: 6, trecho: "rato", sugestao: "x", comentario: "" })).status).toBe(400);
    const v = await ver(org);
    expect(v.notas.find((n) => n.id === ids.troca)).toMatchObject({ tipo: "troca", sugestao: "branco", estado: "aberta" });
  });

  it("os dois respondem; o autor só aceita ou recusa depois da decisão", async () => {
    expect((await api(`/conta/submissoes/${id}/notas/${ids.coment}/respostas`, { method: "POST", headers: org, json: { texto: "Veja o título." } })).status).toBe(200);
    expect((await api(`/conta/submissoes/${id}/notas/${ids.troca}/aceitar`, { method: "POST", headers: autora })).status).toBe(404); // antes da decisão o autor nem vê
    await api(`/conta/submissoes/${id}/decisao`, { method: "POST", headers: org, json: { decisao: "aprovado_modificacoes", parecer: "Ajustes." } });
    expect((await api(`/conta/submissoes/${id}/notas/${ids.coment}/respostas`, { method: "POST", headers: autora, json: { texto: "É gato mesmo." } })).status).toBe(200);
    expect((await api(`/conta/submissoes/${id}/notas/${ids.troca}/aceitar`, { method: "POST", headers: org })).status).toBe(404);
    // concluir antes de decidir todas: recusado
    expect((await api(`/conta/submissoes/${id}/concluir`, { method: "POST", headers: autora })).status).toBe(409);
    expect((await api(`/conta/submissoes/${id}/notas/${ids.troca}/aceitar`, { method: "POST", headers: autora })).status).toBe(200);
    expect((await api(`/conta/submissoes/${id}/notas/${ids.inclui}/aceitar`, { method: "POST", headers: autora })).status).toBe(200);
    expect((await api(`/conta/submissoes/${id}/notas/${ids.exclui}/recusar`, { method: "POST", headers: autora })).status).toBe(200);
    const v = await ver(autora);
    expect(v.notas.find((n) => n.id === ids.coment)!.respostas.map((x) => x.texto)).toEqual(["Veja o título.", "É gato mesmo."]);
    expect(v.notas.find((n) => n.id === ids.exclui)!.estado).toBe("recusada");
  });

  it("Word baixado traz as sugestões como alterações controladas e as respostas", async () => {
    const r = await api(`/conta/submissoes/${id}/arquivo`, { headers: org });
    const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
    const doc = new TextDecoder().decode(z["word/document.xml"]);
    expect(doc).toMatch(/<w:del [^>]*w:author="Ana Revisora"[^>]*><w:r>(<w:rPr>[\s\S]*?<\/w:rPr>)?<w:delText xml:space="preserve">preto<\/w:delText>/);
    expect(doc).toMatch(/<w:ins [^>]*><w:r>(<w:rPr>[\s\S]*?<\/w:rPr>)?<w:t xml:space="preserve">branco<\/w:t>/);
    expect(doc).toContain(">bem</w:t>".replace("bem", " bem"));
    const com = new TextDecoder().decode(z["word/comments.xml"]);
    expect(com).toContain("Bicho certo?");
    expect(com).toContain("É gato mesmo.");
    expect(new TextDecoder().decode(z["word/commentsExtended.xml"])).toContain("w15:paraIdParent");
  });

  it("concluir: as aceitas entram sozinhas, vira a versão 2 e volta para avaliação", async () => {
    const r = await api(`/conta/submissoes/${id}/concluir`, { method: "POST", headers: autora });
    expect(r.status).toBe(200);
    const v = await ver(autora);
    expect(v.versao).toBe(2);
    expect(v.situacao).toBe("enviado");
    expect(v.html).toContain("O gato branco dorme bem.");
    expect(v.html).toContain("Texto final.");
    const w = await api(`/conta/submissoes/${id}/arquivo`, { headers: autora });
    const doc = new TextDecoder().decode(unzipSync(new Uint8Array(await w.arrayBuffer()))["word/document.xml"]);
    expect(doc).not.toContain("w:del ");
    expect(doc.replace(/<[^>]+>/g, "")).toContain("O gato branco dorme bem.");
  });
});
