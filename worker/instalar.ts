/**
 * Assistente de primeiro acesso (/instalar). Enquanto não há administrador (tabela users vazia e sem as variáveis
 * antigas ADMIN_EMAIL + ADMIN_PASSWORD_HASH), o site leva a /instalar. A prova de que quem instala é o dono é o
 * código de instalação: no Node, gerado na primeira partida em dados/CODIGO-DE-INSTALACAO.txt; na Cloudflare, o
 * segredo CODIGO_INSTALACAO que o instalador cria e mostra. Depois de instalado, nunca mais.
 */
import { z } from "zod";
import { Aparencia, Idiomas, lerConfig } from "./config";
import { hashPassword } from "./password";
import { sha256 } from "./sessao";

type Amb = { DB: D1Database; CODIGO_INSTALACAO?: string; ADMIN_EMAIL?: string; ADMIN_PASSWORD_HASH?: string };

export const InstalarInput = z.object({
  codigo: z.string().trim().min(1).max(200),
  nome: z.string().trim().min(1, "Escreva o nome do site").max(80),
  slogan: z.string().trim().max(160),
  email: z.email("E-mail inválido").max(200),
  senha: z.string().min(12, "A senha precisa de 12 caracteres ou mais").max(200),
  idiomas: Idiomas.shape.ativos,
  tema: z.uuid().nullable(),
});
export type DadosInstalacao = z.input<typeof InstalarInput>;

export async function instalacaoPendente(amb: Amb): Promise<boolean> {
  if (amb.ADMIN_EMAIL && amb.ADMIN_PASSWORD_HASH) return false;
  return (await amb.DB.prepare("SELECT count(*) AS n FROM users").first<{ n: number }>())?.n === 0;
}

/** Compara pelo hash: o tempo da comparação não revela quantas letras do código acertaram. */
const mesmoCodigo = async (a: string, b: string) => (await sha256(a)) === (await sha256(b));

export async function instalar(
  amb: Amb,
  entrada: DadosInstalacao,
): Promise<{ ok: true } | { erro: "ja-instalado" | "sem-codigo" | "codigo" | "tema" }> {
  const d = InstalarInput.parse(entrada);
  if (!(await instalacaoPendente(amb))) return { erro: "ja-instalado" };
  if (!amb.CODIGO_INSTALACAO) return { erro: "sem-codigo" };
  if (!(await mesmoCodigo(d.codigo, amb.CODIGO_INSTALACAO))) return { erro: "codigo" };
  const db = amb.DB;

  let cores: Record<string, string> | null = null;
  if (d.tema) {
    const t = await db.prepare("SELECT dados FROM temas WHERE id = ? AND origem = 'pronto'").bind(d.tema).first<{ dados: string }>();
    if (!t) return { erro: "tema" };
    cores = (JSON.parse(t.dados) as { cores: Record<string, string> }).cores;
  }
  const agora = new Date().toISOString();
  // Primeiro o administrador, só se a tabela ainda estiver vazia: duas instalações ao mesmo tempo criam um só.
  const r = await db
    .prepare(
      "INSERT INTO users (id, email, password_hash, papel, created_at, updated_at) SELECT ?, ?, ?, 'admin', ?, ? WHERE NOT EXISTS (SELECT 1 FROM users)",
    )
    .bind(crypto.randomUUID(), d.email.toLowerCase(), await hashPassword(d.senha), agora, agora)
    .run();
  if (!r.meta.changes) return { erro: "ja-instalado" };

  const site = JSON.parse((await db.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>())?.data ?? "{}");
  const cfg = await lerConfig(db);
  const aparencia = cores ? Aparencia.parse({ ...cfg.aparencia, cores, tema: null }) : cfg.aparencia;
  const gravar = (chave: string, dado: unknown) =>
    db
      .prepare("INSERT INTO config (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
      .bind(chave, JSON.stringify(dado), agora);
  await db.batch([
    db
      .prepare("INSERT INTO pages (key, data, updated_at) VALUES ('site', ?1, ?2) ON CONFLICT(key) DO UPDATE SET data = ?1, updated_at = ?2")
      .bind(JSON.stringify({ ...site, name: d.nome, tagline: d.slogan }), agora),
    gravar("idiomas", { ativos: d.idiomas }),
    gravar("aparencia", aparencia),
  ]);
  return { ok: true };
}
