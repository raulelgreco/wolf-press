/**
 * Usuários do painel (tabela users). Enquanto a tabela está vazia, o login aceita o administrador das variáveis
 * antigas (ADMIN_EMAIL + ADMIN_PASSWORD_HASH) e o grava na tabela no primeiro acerto; com alguém na tabela,
 * as variáveis deixam de valer. Sem usuário e sem variáveis, ninguém entra (o assistente de instalação cria o primeiro).
 */
import { DUMMY_HASH, verifyPassword } from "./password";

export type Usuario = { id: string; email: string };
type Vars = { ADMIN_EMAIL?: string; ADMIN_PASSWORD_HASH?: string };

const normal = (email: string) => email.trim().toLowerCase();

export async function entrar(db: D1Database, vars: Vars, email: string, senha: string): Promise<Usuario | null> {
  const e = normal(email);
  const u = await db.prepare("SELECT id, email, password_hash FROM users WHERE email = ?").bind(e).first<Usuario & { password_hash: string }>();
  if (u) return (await verifyPassword(senha, u.password_hash)) ? { id: u.id, email: u.email } : null;

  const vazia = (await db.prepare("SELECT count(*) AS n FROM users").first<{ n: number }>())?.n === 0;
  const hash = vars.ADMIN_PASSWORD_HASH ?? "";
  const daVariavel = vazia && !!hash && !!vars.ADMIN_EMAIL && e === normal(vars.ADMIN_EMAIL);
  // Sempre confere um hash (mesmo inválido), para o tempo de resposta não revelar se o e-mail existe.
  const ok = await verifyPassword(senha, daVariavel ? hash : DUMMY_HASH);
  if (!daVariavel || !ok) return null;
  const agora = new Date().toISOString();
  // OR IGNORE: dois primeiros logins ao mesmo tempo gravam uma linha só.
  await db
    .prepare("INSERT OR IGNORE INTO users (id, email, password_hash, papel, created_at, updated_at) VALUES (?, ?, ?, 'admin', ?, ?)")
    .bind(crypto.randomUUID(), e, hash, agora, agora)
    .run();
  return db.prepare("SELECT id, email FROM users WHERE email = ?").bind(e).first<Usuario>();
}

/** Usuário dono da sessão; sessões antigas (sem dono) valem para o primeiro administrador. */
export async function usuarioDaSessao(db: D1Database, tokenHash: string): Promise<Usuario | null> {
  return db
    .prepare(
      `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = coalesce(s.user_id, (SELECT id FROM users ORDER BY created_at LIMIT 1))
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(tokenHash, new Date().toISOString())
    .first<Usuario>();
}
