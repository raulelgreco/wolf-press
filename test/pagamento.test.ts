// Pagamento do autor aprovado (Mercado Pago, Checkout Pro): endereço de entrega, exemplares adicionais, aviso assinado.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { pedirLink } from "../worker/contas";
import { ASSINATURA_MP_FALSA } from "./falsos";

const ORIGIN = "https://site.test";
let ipN = 10;
const api = (path: string, init: RequestInit & { json?: unknown } = {}) => {
  const { json, ...rest } = init;
  return SELF.fetch(`${ORIGIN}/api${path}`, {
    ...rest,
    headers: { origin: ORIGIN, "cf-connecting-ip": `3.3.3.${ipN++}`, ...(json ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json ? JSON.stringify(json) : rest.body,
  });
};
const entrar = async (email: string) => {
  const token = await pedirLink(env.DB, email, "/conta");
  const r = await api("/conta/entrar", { method: "POST", json: { token } });
  await env.DB.prepare("UPDATE contas SET cpf = '52998224725', telefone = '44999990000', instituicao = 'UEM', titulacao = 'mestrado', termos_em = '2026-01-01', nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ?").bind(email, email).run();
  return { cookie: (r.headers.get("set-cookie") ?? "").split(";")[0]! };
};
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Aviso do Mercado Pago como ele manda: assinatura HMAC de "id:<data.id>;request-id:<x-request-id>;ts:<ts>;". */
async function aviso(pagamento: string, segredo = ASSINATURA_MP_FALSA) {
  const ts = "1766300000";
  const rid = `req-${ipN}`;
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const v1 = hex(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(`id:${pagamento};request-id:${rid};ts:${ts};`)));
  return SELF.fetch(`${ORIGIN}/api/pagamentos/mercadopago?data.id=${encodeURIComponent(pagamento)}&type=payment`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": rid },
    body: JSON.stringify({ type: "payment", action: "payment.updated", data: { id: pagamento } }),
  });
}
const ENDERECO = { destinatario: "Autora Paga", cep: "01310-100", logradouro: "Av. Paulista", numero: "1000", complemento: "ap. 5", bairro: "Bela Vista", cidade: "São Paulo", uf: "SP", telefone: "11 99999-0000" };
const agora = new Date().toISOString();

let autora: { cookie: string };
let org: { cookie: string };
let contaId = "";
beforeAll(async () => {
  await env.DB.prepare("INSERT OR REPLACE INTO config (key, data, updated_at) VALUES ('contas', '{\"ativo\":true}', ?)").bind(agora).run();
  autora = await entrar("autora.pg@exemplo.com");
  org = await entrar("org.pg@exemplo.com");
  // Estar na chamada não basta: o painel dá o nível de organizador.
  await env.DB.prepare("UPDATE contas SET papel = 'organizador' WHERE email = ?").bind("org.pg@exemplo.com").run();
  contaId = (await env.DB.prepare("SELECT id FROM contas WHERE email = 'autora.pg@exemplo.com'").first<{ id: string }>())!.id;
  const cobranca = { valor: 35000, inclusos: 2, adicional: 6000 };
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO paginas (id, slug, tipo, modelo, title, created_at, updated_at) VALUES ('ppg', 'chamadas-pg', 'chamadas', '', 'Chamadas', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('cpg', 'ppg', 'Coletânea Paga', '2099-12-31', 'paga', ?, ?, ?)").bind(
      JSON.stringify({ organizadores: "org.pg@exemplo.com", cobranca }),
      agora,
      agora,
    ),
    env.DB.prepare("INSERT OR REPLACE INTO items (id, pagina_id, title, date, slug, extra, created_at, updated_at) VALUES ('csv', 'ppg', 'Sem valor', '2099-12-31', 'sem-valor', '{}', ?, ?)").bind(agora, agora),
    env.DB.prepare("INSERT INTO submissoes (id, item_id, conta_id, titulo, resumo, situacao, created_at, updated_at) VALUES ('s-ok', 'cpg', ?, 'Aprovado', 'r', 'aprovado', ?, ?)").bind(contaId, agora, agora),
    env.DB.prepare("INSERT INTO submissoes (id, item_id, conta_id, titulo, resumo, situacao, created_at, updated_at) VALUES ('s-espera', 'cpg', ?, 'Esperando', 'r', 'enviado', ?, ?)").bind(contaId, agora, agora),
    env.DB.prepare("INSERT INTO submissoes (id, item_id, conta_id, titulo, resumo, situacao, created_at, updated_at) VALUES ('s-semvalor', 'csv', ?, 'Sem valor', 'r', 'aprovado', ?, ?)").bind(contaId, agora, agora),
  ]);
});

describe("pagamento do autor aprovado", () => {
  let pedido = "";
  it("só depois de aprovado, só o autor, só com valor definido e endereço completo", async () => {
    const corpo = { adicionais: 3, endereco: ENDERECO };
    expect((await api("/conta/submissoes/s-espera/pedido", { method: "POST", headers: autora, json: corpo })).status).toBe(409);
    expect((await api("/conta/submissoes/s-semvalor/pedido", { method: "POST", headers: autora, json: corpo })).status).toBe(409);
    expect((await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: org, json: corpo })).status).toBe(404);
    expect((await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { ...corpo, endereco: { ...ENDERECO, cep: "123" } } })).status).toBe(400);
    expect((await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { ...corpo, adicionais: -1 } })).status).toBe(400);
  });

  it("cria a cobrança no Mercado Pago com o valor calculado no servidor e devolve o link", async () => {
    const r = await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { adicionais: 3, endereco: ENDERECO, valor: 1 } });
    expect(r.status).toBe(200);
    const { link } = await r.json<{ link: string }>();
    expect(link).toMatch(/^https:\/\/www\.mercadopago\.com\.br\/checkout\//);
    const linha = await env.DB.prepare("SELECT id, valor, adicionais, status, endereco FROM pedidos WHERE submissao_id = 's-ok'").first<{ id: string; valor: number; adicionais: number; status: string; endereco: string }>();
    expect(linha).toMatchObject({ valor: 53000, adicionais: 3, status: "pendente" });
    expect(JSON.parse(linha!.endereco)).toMatchObject({ cep: "01310-100", uf: "SP" });
    pedido = linha!.id;
    const eco = new URL(link).searchParams.get("eco")!;
    const pref = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(eco), (c) => c.charCodeAt(0)))) as { items: { title: string; quantity: number; unit_price: number; currency_id: string }[]; external_reference: string; notification_url: string; back_urls: { success: string } };
    expect(pref.items).toEqual([
      expect.objectContaining({ quantity: 1, unit_price: 350, currency_id: "BRL" }),
      expect.objectContaining({ quantity: 3, unit_price: 60, currency_id: "BRL" }),
    ]);
    expect(pref.items[0]!.title).toContain("Coletânea Paga");
    expect(pref.external_reference).toBe(pedido);
    expect(pref.notification_url).toBe(`${env.SITE_URL}/api/pagamentos/mercadopago`);
    expect(pref.back_urls.success).toBe(`${env.SITE_URL}/conta/textos/s-ok?pagamento=retorno`);
    // De novo (ex.: mudou o endereço): o mesmo pedido pendente é atualizado, sem duplicar.
    await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { adicionais: 0, endereco: ENDERECO } });
    expect((await env.DB.prepare("SELECT count(*) n, max(valor) v FROM pedidos WHERE submissao_id = 's-ok'").first<{ n: number; v: number }>())).toEqual({ n: 1, v: 35000 });
    await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { adicionais: 3, endereco: ENDERECO } });
  });

  it("aviso sem assinatura certa é recusado; pendente, valor errado ou pedido trocado não viram pago", async () => {
    expect((await aviso(`approved~${pedido}~530`, "outro-segredo")).status).toBe(401);
    expect((await SELF.fetch(`${ORIGIN}/api/pagamentos/mercadopago?data.id=1`, { method: "POST", body: "{}" })).status).toBe(401);
    for (const p of [`pending~${pedido}~530`, `approved~${pedido}~1`, `approved~outro~530`]) {
      expect((await aviso(p)).status).toBe(200);
      expect((await env.DB.prepare("SELECT status FROM pedidos WHERE id = ?").bind(pedido).first<{ status: string }>())?.status).toBe("pendente");
    }
  });

  it("pagamento aprovado: pedido pago; autor e organizador veem; não dá para pagar de novo", async () => {
    expect((await aviso(`approved~${pedido}~530`)).status).toBe(200);
    expect(await env.DB.prepare("SELECT status, mp_pagamento FROM pedidos WHERE id = ?").bind(pedido).first()).toEqual({ status: "pago", mp_pagamento: `approved~${pedido}~530` });
    expect((await aviso(`approved~${pedido}~530`)).status).toBe(200); // repetido: nada muda
    const t = await (await api("/conta/submissoes/s-ok", { headers: autora })).json<{ pedido: { status: string; valor: number; adicionais: number } }>();
    expect(t.pedido).toMatchObject({ status: "pago", valor: 53000, adicionais: 3 });
    const o = await (await api("/conta/organizacao", { headers: org })).json<{ submissoes: { id: string; pagamento: string }[] }[]>();
    expect(o[0]!.submissoes.find((s) => s.id === "s-ok")?.pagamento).toBe("pago");
    expect((await api("/conta/submissoes/s-ok/pedido", { method: "POST", headers: autora, json: { adicionais: 1, endereco: ENDERECO } })).status).toBe(409);
  });

  it("na volta do Mercado Pago o autor confere o pagamento (sem esperar o aviso)", async () => {
    await env.DB.prepare("UPDATE pedidos SET status = 'pendente', mp_pagamento = NULL WHERE id = ?").bind(pedido).run();
    const r = await api("/conta/submissoes/s-ok/pedido/conferir", { method: "POST", headers: autora, json: { pagamento: `approved~${pedido}~530` } });
    expect(await r.json()).toMatchObject({ status: "pago" });
  });

  it("a chamada mostra o preço no site público, sem os e-mails", async () => {
    const txt = await (await api("/paginas/chamadas-pg")).text();
    expect(txt).toContain("Coletânea Paga");
    expect(txt).toContain('"cobranca":{"valor":35000,"inclusos":2,"adicional":6000}');
    expect(txt).not.toContain("exemplo.com");
  });
});
