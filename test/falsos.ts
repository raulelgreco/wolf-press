// Dados falsos dos testes, usados nas duas suítes (Cloudflare e Node).
// Senha de teste: "senha-de-teste-123" (hash fixo, só existe aqui).
export const TEST_HASH = "pbkdf2_sha256$1000$c2FsLXRlc3RlLTEyMzQ1Ng$xTzgCBdH6LL7CMQboIYe3ngpeuIIGhc9NSOQ99b1wEQ";

const variante = (id: string, arq: string) => ({ url: { woff2: `https://cdn.jsdelivr.net/fontsource/fonts/${id}@5.0.0/${arq}` } });
const META = (id: string, family: string) => ({
  id,
  family,
  category: "serif",
  subsets: ["latin"],
  variants: { "400": { normal: { latin: variante(id, "latin-400-normal.woff2") } }, "700": { normal: { latin: variante(id, "latin-700-normal.woff2") } } },
});
export function falsoFontsource(req: Request): Response | Promise<Response> {
  const u = new URL(req.url);
  const json = (d: unknown) => new Response(JSON.stringify(d), { headers: { "content-type": "application/json" } });
  if (u.host === "api.fontsource.org" && u.pathname === "/v1/fonts")
    return json([
      { id: "fonte-teste", family: "Fonte Teste", category: "serif", type: "google" },
      { id: "fonte-ruim", family: "Fonte Ruim", category: "sans-serif", type: "google" },
      { id: "inter", family: "Inter", category: "sans-serif", type: "google" },
      { id: "cardo", family: "Cardo", category: "serif", type: "google" },
      { id: "fonte-caida", family: "Fonte Caida", category: "serif", type: "google" },
    ]);
  // A API devolve uma página de erro em vez de JSON, só para esta fonte.
  if (u.pathname === "/v1/fonts/fonte-caida") return new Response("<html>fora do ar</html>");
  const m = u.host === "api.fontsource.org" && /^\/v1\/fonts\/([a-z0-9-]+)$/.exec(u.pathname);
  if (m) return json(META(m[1]!, m[1]!.split("-").map((p) => p[0]!.toUpperCase() + p.slice(1)).join(" ")));
  if (u.host === "oauth2.googleapis.com" && u.pathname === "/token") return googleFalso(req);
  if (u.host === "login.microsoftonline.com" && u.pathname === "/common/oauth2/v2.0/token") return microsoftFalso(req);
  if (u.host === "orcid.org" && u.pathname === "/oauth/token") return orcidFalso(req);
  if (u.host === "api.mercadopago.com") return mercadoPagoFalso(req, u);
  if (u.host === "cdn.jsdelivr.net") return new Response(u.pathname.includes("fonte-ruim") ? "<html>erro</html>" : "wOF2" + "0".repeat(60));
  return new Response("fora do ar nos testes", { status: 599 });
}


// Google falso: o "code" escolhe a resposta. O id_token vem direto do Google (TLS), então só o conteúdo importa.
const b64u = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
async function googleFalso(req: Request): Promise<Response> {
  const f = new URLSearchParams(await req.text());
  if (f.get("client_secret") !== "segredo-teste" || !f.get("code_verifier")) return new Response('{"error":"invalid_client"}', { status: 401 });
  const base = { iss: "https://accounts.google.com", aud: "cliente-teste", sub: "g-123", email: "autora.google@gmail.com", email_verified: true, name: "Autora Google", exp: Math.floor(Date.now() / 1000) + 600 };
  const payload = f.get("code") === "outro-app" ? { ...base, aud: "outro" } : f.get("code") === "sem-email" ? { ...base, sub: "g-9", email_verified: false } : base;
  return new Response(JSON.stringify({ id_token: `${b64u({ alg: "RS256" })}.${b64u(payload)}.assinatura` }), { headers: { "content-type": "application/json" } });
}

// Microsoft e ORCID falsos, no mesmo jeito do Google.
const comToken = (payload: object, extra: object = {}) => new Response(JSON.stringify({ id_token: `${b64u({ alg: "RS256" })}.${b64u(payload)}.assinatura`, ...extra }), { headers: { "content-type": "application/json" } });
async function microsoftFalso(req: Request): Promise<Response> {
  const f = new URLSearchParams(await req.text());
  if (f.get("client_secret") !== "segredo-teste" || !f.get("code_verifier")) return new Response('{"error":"invalid_client"}', { status: 401 });
  const tid = "9188040d-6c67-4c5b-b112-36a304b66dad";
  const base = { iss: `https://login.microsoftonline.com/${tid}/v2.0`, tid, aud: "ms-teste", sub: "ms-1", email: "davi@outlook.com", name: "Davi Microsoft", exp: Math.floor(Date.now() / 1000) + 600 };
  return comToken(f.get("code") === "outro-app" ? { ...base, aud: "outro" } : base);
}
async function orcidFalso(req: Request): Promise<Response> {
  const f = new URLSearchParams(await req.text());
  if (f.get("client_secret") !== "segredo-teste") return new Response('{"error":"invalid_client"}', { status: 401 });
  const id = "0000-0002-1825-0097";
  const base = { iss: "https://orcid.org", aud: "orcid-teste", sub: id, given_name: "Carla", family_name: "Orcid", exp: Math.floor(Date.now() / 1000) + 600 };
  return comToken(f.get("code") === "outro-app" ? { ...base, aud: "outro" } : base, { orcid: id, name: "Carla Orcid" });
}

// Mercado Pago falso. Preferência: o init_point leva o corpo recebido (eco=, base64) para o teste conferir.
// Pagamento "<status>~<pedido>~<valor>": o id diz o que o falso responde (status, external_reference, valor).
export const TOKEN_MP_FALSO = "token-falso-dos-testes";
export const ASSINATURA_MP_FALSA = "assinatura-falsa-dos-testes";
async function mercadoPagoFalso(req: Request, u: URL): Promise<Response> {
  if (req.headers.get("authorization") !== ["Bearer", TOKEN_MP_FALSO].join(" ")) return new Response('{"message":"invalid token"}', { status: 401 });
  const json = (d: unknown) => new Response(JSON.stringify(d), { headers: { "content-type": "application/json" } });
  if (req.method === "POST" && u.pathname === "/checkout/preferences") {
    const eco = btoa(String.fromCharCode(...new TextEncoder().encode(await req.text())));
    return json({ id: "pref-teste", init_point: `https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref-teste&eco=${encodeURIComponent(eco)}` });
  }
  const m = u.pathname.match(/^\/v1\/payments\/(.+)$/);
  if (m) {
    const [status, pedido, valor] = decodeURIComponent(m[1]!).split("~");
    return json({ id: m[1], status, external_reference: pedido, transaction_amount: Number(valor), currency_id: "BRL" });
  }
  return new Response("{}", { status: 404 });
}
