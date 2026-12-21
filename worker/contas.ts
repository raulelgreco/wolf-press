/**
 * Contas de autor (módulo de chamadas para publicação): e-mail e senha, ou Google, Microsoft e ORCID (OpenID com PKCE).
 * O link no e-mail (uso único, 15 min) confirma o e-mail e troca a senha. Sessão própria, num cookie diferente do painel: conta de autor nunca abre o painel.
 * O banco guarda só o resumo (sha256) dos códigos de link e de sessão.
 */
import { b64url } from "./b64";
import { sha256 } from "./sessao";

export const COOKIE_CONTA = "__Host-wp_conta";
export const COOKIE_OAUTH = "__Host-wp_oauth";
export const DIAS_SESSAO = 30;
const MIN_LINK = 15;

const agora = () => new Date().toISOString();
const novoCodigo = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export const emailLimpo = (e: string) => e.trim().toLowerCase();

/** Para onde voltar depois de entrar: só caminho do próprio site ("/x"), nunca "//outro" nem endereço completo. */
export const destinoSeguro = (d: unknown) => (typeof d === "string" && /^\/(?![/\\])[\w\-./?=&%#]*$/.test(d) && d.length <= 300 ? d : "/conta");

export type Conta = { id: string; email: string; nome: string; papel: Papel };
/** Níveis, do menor para o maior. Admin e editor entram no painel; organizador avalia as chamadas em que está. */
export const PAPEIS = ["autor", "organizador", "editor", "admin"] as const;
export type Papel = (typeof PAPEIS)[number];
export const nivel = (p: string) => Math.max(0, PAPEIS.indexOf(p as Papel));

/** Cria o link de entrada e devolve o código (vai no e-mail; no banco fica só o resumo). */
/** Vínculo com um provedor que só vale depois de a pessoa abrir o link do e-mail. */
export type Liga = { provedor: "microsoft" | "orcid" | "google"; sub: string; nome: string; sugestao?: string };
export async function pedirLink(db: D1Database, email: string, destino?: unknown, liga?: Liga) {
  const codigo = novoCodigo();
  await db.prepare("DELETE FROM contas_links WHERE expires_at < ?").bind(agora()).run();
  await db
    .prepare("INSERT INTO contas_links (token_hash, email, destino, expires_at, liga) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256(codigo), emailLimpo(email), destinoSeguro(destino), new Date(Date.now() + MIN_LINK * 60_000).toISOString(), liga ? JSON.stringify(liga) : null)
    .run();
  return codigo;
}

/** Usa o link (uma vez só): devolve e-mail e destino, ou null se não existe ou venceu. */
export async function usarLink(db: D1Database, codigo: unknown) {
  if (typeof codigo !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(codigo)) return null;
  const r = await db.prepare("DELETE FROM contas_links WHERE token_hash = ? RETURNING email, destino, expires_at, liga").bind(await sha256(codigo)).first<{ email: string; destino: string; expires_at: string; liga: string | null }>();
  if (!r || r.expires_at < agora() || !r.email) return null;
  return { email: r.email, destino: r.destino, liga: r.liga ? (JSON.parse(r.liga) as Liga) : null };
}

/** Conta do e-mail (cria se não existe); com o Google, liga o identificador e completa o nome vazio. */
export async function contaDoEmail(db: D1Database, email: string, google?: { sub: string; nome: string }): Promise<Conta> {
  const e = emailLimpo(email);
  const achada =
    (google && (await db.prepare("SELECT id, email, nome, papel FROM contas WHERE google_sub = ?").bind(google.sub).first<Conta>())) ||
    (await db.prepare("SELECT id, email, nome, papel FROM contas WHERE email = ?").bind(e).first<Conta>());
  if (achada) {
    // Chegou pelo link do e-mail ou pelo Google: o e-mail é dela.
    await db.prepare("UPDATE contas SET confirmado = 1 WHERE id = ? AND confirmado = 0").bind(achada.id).run();
    if (google) {
      await db.prepare("UPDATE contas SET google_sub = ?, nome = CASE WHEN nome = '' THEN ? ELSE nome END, updated_at = ? WHERE id = ?").bind(google.sub, google.nome.slice(0, 120), agora(), achada.id).run();
      return { ...achada, nome: achada.nome || google.nome.slice(0, 120) };
    }
    return achada;
  }
  const c: Conta = { id: crypto.randomUUID(), email: e, nome: (google?.nome ?? "").slice(0, 120), papel: "autor" };
  await db.prepare("INSERT INTO contas (id, email, nome, google_sub, confirmado, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)").bind(c.id, c.email, c.nome, google?.sub ?? null, agora(), agora()).run();
  return c;
}

export async function criarSessao(db: D1Database, contaId: string) {
  const codigo = novoCodigo();
  await db.prepare("DELETE FROM contas_sessoes WHERE expires_at < ?").bind(agora()).run();
  await db.prepare("INSERT INTO contas_sessoes (token_hash, conta_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(codigo), contaId, new Date(Date.now() + DIAS_SESSAO * 86_400_000).toISOString()).run();
  return codigo;
}

export async function contaDaSessao(db: D1Database, codigo: string | undefined): Promise<Conta | null> {
  if (!codigo || !/^[A-Za-z0-9_-]{43}$/.test(codigo)) return null;
  return db
    .prepare("SELECT c.id, c.email, c.nome, c.papel FROM contas_sessoes s JOIN contas c ON c.id = s.conta_id WHERE s.token_hash = ? AND s.expires_at > ?")
    .bind(await sha256(codigo), agora())
    .first<Conta>();
}

export const encerrarSessao = async (db: D1Database, codigo: string) => db.prepare("DELETE FROM contas_sessoes WHERE token_hash = ?").bind(await sha256(codigo)).run();

/** Apaga a conta e tudo dela (LGPD): sessões, textos enviados, versões e os arquivos no depósito. */
export async function apagarConta(db: D1Database, media: R2Bucket, id: string) {
  const { results } = await db.prepare("SELECT v.arquivo FROM submissoes_versoes v JOIN submissoes s ON s.id = v.submissao_id WHERE s.conta_id = ?").bind(id).all<{ arquivo: string }>();
  if (results.length) await media.delete(results.map((r) => r.arquivo));
  await db.batch([
    // Pedidos pagos ficam (registro fiscal da editora); os pendentes saem junto.
    db.prepare("DELETE FROM pedidos WHERE conta_id = ? AND status != 'pago'").bind(id),
    db.prepare("DELETE FROM submissoes_notas WHERE versao_id IN (SELECT v.id FROM submissoes_versoes v JOIN submissoes s ON s.id = v.submissao_id WHERE s.conta_id = ?)").bind(id),
    db.prepare("DELETE FROM submissoes_versoes WHERE submissao_id IN (SELECT id FROM submissoes WHERE conta_id = ?)").bind(id),
    db.prepare("DELETE FROM submissoes WHERE conta_id = ?").bind(id),
    db.prepare("DELETE FROM contas_sessoes WHERE conta_id = ?").bind(id),
    db.prepare("DELETE FROM contas WHERE id = ?").bind(id),
  ]);
}

// ---------- chamadas ----------
/** E-mails dos organizadores escritos pela editora no item da chamada. */
export const organizadoresDe = (extra: string) => {
  try {
    const o = (JSON.parse(extra || "{}") as { organizadores?: string }).organizadores ?? "";
    return o.split(/[\s,;]+/).map(emailLimpo).filter((e) => e.includes("@"));
  } catch {
    return [];
  }
};
const hojeNoBrasil = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
/** Aberta até o fim do dia do prazo (horário de Brasília); sem prazo, aberta. */
export const chamadaAberta = (prazo: string) => !/^\d{4}-\d{2}-\d{2}/.test(prazo) || hojeNoBrasil() <= prazo.slice(0, 10);
export type Chamada = { id: string; title: string; date: string; extra: string; slug: string; pagina: string };
export const lerChamada = (db: D1Database, id: string) =>
  db
    .prepare("SELECT i.id, i.title, i.date, i.extra, i.slug, p.slug AS pagina FROM items i JOIN paginas p ON p.id = i.pagina_id WHERE i.id = ? AND p.tipo = 'chamadas' AND i.published = 1")
    .bind(id)
    .first<Chamada>();

// ---------- Dados do autor ----------
export const TITULACOES = ["graduando", "graduacao", "especializacao", "mestrando", "mestrado", "doutorando", "doutorado", "pos-doutorado"] as const;
/** CPF com os dois dígitos verificadores certos (só números na volta). */
export function cpfValido(cpf: string) {
  const n = cpf.replace(/\D/g, "");
  if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false;
  const dv = (k: number) => {
    let s = 0;
    for (let i = 0; i < k; i++) s += Number(n[i]) * (k + 1 - i);
    return ((s * 10) % 11) % 10;
  };
  return dv(9) === Number(n[9]) && dv(10) === Number(n[10]);
}
export type Perfil = { nome: string; cpf: string; telefone: string; instituicao: string; titulacao: string; lattes: string; orcid: string; termos_em: string | null };
/** Pronto para enviar texto: dados obrigatórios e aceite dos termos. */
export const perfilCompleto = (p: Perfil) => !!(p.nome && p.cpf && p.telefone && p.instituicao && p.titulacao && p.termos_em);
export const lerPerfil = (db: D1Database, id: string) =>
  db.prepare("SELECT nome, cpf, telefone, instituicao, titulacao, lattes, orcid, termos_em FROM contas WHERE id = ?").bind(id).first<Perfil>();

// ---------- Provedores: Google, Microsoft e ORCID (OpenID Connect, código + PKCE) ----------
export const PROVEDORES = {
  google: { ida: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", escopo: "openid email profile", coluna: "google_sub" },
  microsoft: { ida: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: "https://login.microsoftonline.com/common/oauth2/v2.0/token", escopo: "openid email profile", coluna: "microsoft_sub" },
  orcid: { ida: "https://orcid.org/oauth/authorize", token: "https://orcid.org/oauth/token", escopo: "openid", coluna: "orcid_sub" },
} as const;
export type Provedor = keyof typeof PROVEDORES;
export const ehProvedor = (p: string): p is Provedor => Object.hasOwn(PROVEDORES, p);
type Ida = { clientId: string; volta: string; state: string; desafio: string };
export const urlDoProvedor = (p: Provedor, o: Ida) =>
  `${PROVEDORES[p].ida}?` +
  new URLSearchParams({ client_id: o.clientId, redirect_uri: o.volta, response_type: "code", scope: PROVEDORES[p].escopo, state: o.state, code_challenge: o.desafio, code_challenge_method: "S256", ...(p === "orcid" ? {} : { prompt: "select_account" }) });

/** Quem voltou do provedor. email só quando o provedor garante que é da pessoa (Google com e-mail confirmado). */
export async function voltaDoProvedor(p: Provedor, o: { clientId: string; segredo: string; volta: string; code: string; verificador: string }) {
  if (p === "google") {
    const g = await voltaDoGoogle(o);
    return g && { sub: g.sub, nome: g.nome, email: g.email, sugestao: g.email };
  }
  const r = await fetch(PROVEDORES[p].token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ code: o.code, client_id: o.clientId, client_secret: o.segredo, redirect_uri: o.volta, grant_type: "authorization_code", code_verifier: o.verificador }),
  }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json().catch(() => null)) as { id_token?: string; name?: string } | null;
  const t = d?.id_token ? lerJwt(d.id_token) : null;
  if (!t || t.aud !== o.clientId || typeof t.exp !== "number" || t.exp * 1000 < Date.now() || typeof t.sub !== "string" || !t.sub) return null;
  if (p === "microsoft") {
    // Cada organização tem o seu emissor; tem de bater com o tid do próprio token.
    if (typeof t.tid !== "string" || t.iss !== `https://login.microsoftonline.com/${t.tid}/v2.0`) return null;
    // O e-mail da Microsoft pode não ter sido conferido: só sugestão, a pessoa confirma pelo link.
    return { sub: t.sub, nome: typeof t.name === "string" ? t.name : "", email: null, sugestao: typeof t.email === "string" ? t.email : "" };
  }
  if (t.iss !== "https://orcid.org") return null;
  const nome = d?.name || [t.given_name, t.family_name].filter((x) => typeof x === "string").join(" ");
  return { sub: t.sub, nome: String(nome), email: null, sugestao: "" };
}

/** Conta já ligada ao provedor; sem ela, null. */
export const contaDoProvedor = (db: D1Database, p: Provedor, sub: string) =>
  db.prepare(`SELECT id, email, nome, papel FROM contas WHERE ${PROVEDORES[p].coluna} = ?`).bind(sub).first<Conta>();

/** Liga a conta ao provedor (depois do link do e-mail): grava o identificador, completa nome e, no ORCID, o ORCID do perfil. */
export async function ligarProvedor(db: D1Database, contaId: string, l: Liga) {
  if (!ehProvedor(l.provedor)) return;
  const col = PROVEDORES[l.provedor].coluna;
  if (await db.prepare(`SELECT 1 FROM contas WHERE ${col} = ? AND id <> ?`).bind(l.sub, contaId).first()) return; // já é de outra conta
  await db
    .prepare(`UPDATE contas SET ${col} = ?, nome = CASE WHEN nome = '' THEN ? ELSE nome END, orcid = CASE WHEN ? AND orcid = '' THEN ? ELSE orcid END, updated_at = ? WHERE id = ?`)
    .bind(l.sub, l.nome.slice(0, 120), l.provedor === "orcid" ? 1 : 0, l.sub, agora(), contaId)
    .run();
}

// ---------- Google (OpenID Connect, código + PKCE) ----------
export const urlDoGoogle = (o: Ida) => urlDoProvedor("google", o);

/** state e verificador PKCE para a ida; o desafio é o sha256 do verificador em base64url. */
export async function idaAoGoogle() {
  const state = novoCodigo();
  const verificador = novoCodigo();
  const desafio = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador))));
  return { state, verificador, desafio };
}

const lerJwt = (t: string) => {
  try {
    const p = t.split(".")[1] ?? "";
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (p.length % 4)) % 4)), (ch) => ch.charCodeAt(0)))) as Record<string, unknown>;
  } catch {
    return null;
  }
};

/**
 * Troca o código pelo id_token direto no Google (TLS: a resposta vem do próprio Google, por isso não precisa
 * conferir a assinatura) e confere emissor, público, validade e e-mail confirmado.
 */
export async function voltaDoGoogle(o: { clientId: string; segredo: string; volta: string; code: string; verificador: string }) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: o.code, client_id: o.clientId, client_secret: o.segredo, redirect_uri: o.volta, grant_type: "authorization_code", code_verifier: o.verificador }),
  }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json().catch(() => null)) as { id_token?: string } | null;
  const p = d?.id_token ? lerJwt(d.id_token) : null;
  if (!p) return null;
  const okEmissor = p.iss === "https://accounts.google.com" || p.iss === "accounts.google.com";
  if (!okEmissor || p.aud !== o.clientId || typeof p.exp !== "number" || p.exp * 1000 < Date.now()) return null;
  if (p.email_verified !== true || typeof p.email !== "string" || typeof p.sub !== "string") return null;
  return { email: p.email, sub: p.sub, nome: typeof p.name === "string" ? p.name : "" };
}
