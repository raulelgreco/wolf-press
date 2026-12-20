/** Sessão do painel: cookie com um token aleatório; o banco guarda só o resumo (sha256) e a validade. */
export const SESSION = "__Host-rs_session";

export async function sha256(value: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...d].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function sessaoValida(db: D1Database, token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const r = await db.prepare("SELECT 1 AS ok FROM sessions WHERE token_hash = ? AND expires_at > ?").bind(await sha256(token), new Date().toISOString()).first();
  return !!r;
}

/** Token da sessão no cabeçalho Cookie de um pedido qualquer (fora do Hono). */
export const tokenDoPedido = (req: Request) =>
  (req.headers.get("cookie") ?? "")
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${SESSION}=`))
    ?.slice(SESSION.length + 1);
