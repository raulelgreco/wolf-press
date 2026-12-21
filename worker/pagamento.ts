/**
 * Mercado Pago (Checkout Pro) por REST, sem SDK (o núcleo roda na Cloudflare e no Node com o mesmo código):
 * cria a preferência (link de pagamento) e lê o pagamento direto na API para confirmar.
 * Os avisos (webhook) só valem com a assinatura x-signature (HMAC-SHA256 com MP_WEBHOOK_SECRET).
 */
const API = "https://api.mercadopago.com";

export type ItemMp = { title: string; quantity: number; unit_price: number };
export async function criarPreferencia(token: string, o: { itens: ItemMp[]; pedido: string; volta: string; aviso: string; publico: boolean; email: string }) {
  const r = await fetch(`${API}/checkout/preferences`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-idempotency-key": `${o.pedido}-${Date.now()}` },
    body: JSON.stringify({
      items: o.itens.map((i) => ({ ...i, currency_id: "BRL" })),
      payer: { email: o.email },
      external_reference: o.pedido,
      notification_url: o.aviso,
      back_urls: { success: o.volta, failure: o.volta, pending: o.volta },
      // O Mercado Pago recusa auto_return com endereço local (http/localhost): só no site publicado.
      ...(o.publico ? { auto_return: "approved" } : {}),
    }),
  }).catch(() => null);
  if (!r?.ok) {
    console.error("mercado pago preferência", r?.status, await r?.text().catch(() => ""));
    return null;
  }
  const d = (await r.json()) as { id?: string; init_point?: string };
  return d.id && d.init_point ? { id: d.id, link: d.init_point } : null;
}

export type PagamentoMp = { id: string; status: string; external_reference: string; transaction_amount: number; currency_id: string };
export async function lerPagamento(token: string, id: string): Promise<PagamentoMp | null> {
  const r = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json()) as Partial<PagamentoMp> & { id?: string | number };
  return { id: String(d.id ?? id), status: String(d.status ?? ""), external_reference: String(d.external_reference ?? ""), transaction_amount: Number(d.transaction_amount), currency_id: String(d.currency_id ?? "") };
}

/** Confere x-signature ("ts=...,v1=...") sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;". */
export async function avisoAssinado(segredo: string, assinatura: string, requestId: string, dataId: string) {
  const partes = Object.fromEntries(assinatura.split(",").map((p) => p.split("=").map((s) => s.trim())));
  const { ts, v1 } = partes as { ts?: string; v1?: string };
  if (!ts || !v1 || !requestId || !dataId || !/^[0-9a-f]{64}$/.test(v1)) return false;
  // Ids alfanuméricos vão em minúsculas na assinatura (regra do Mercado Pago).
  const id = /^[0-9]+$/.test(dataId) ? dataId : dataId.toLowerCase();
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const assin = Uint8Array.from(v1.match(/../g)!.map((h) => parseInt(h, 16)));
  return crypto.subtle.verify("HMAC", chave, assin, new TextEncoder().encode(`id:${id};request-id:${requestId};ts:${ts};`));
}
