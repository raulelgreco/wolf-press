/**
 * Mudanças de banco aplicadas pelo próprio site (sem `wrangler d1 migrations apply`): depois de uma atualização pelo
 * painel, a primeira visita aplica o que falta. Usa a mesma tabela d1_migrations do Wrangler, então um banco
 * preparado pelo comando e um preparado pelo site são o mesmo para os dois. Cada mudança roda num batch (tudo ou nada).
 */
import { MIGRACOES_SQL } from "./migracoes-embutidas";

export const MIGRACOES = MIGRACOES_SQL;

/** Divide um arquivo SQL em comandos: tira comentários "--" e respeita textos entre aspas. */
export function dividirSql(sql: string): string[] {
  const comandos: string[] = [];
  let atual = "";
  let aspas: string | null = null;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (aspas) {
      atual += ch;
      if (ch === aspas) aspas = null;
    } else if (ch === "'" || ch === '"') {
      aspas = ch;
      atual += ch;
    } else if (ch === "-" && sql[i + 1] === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      atual += "\n";
    } else if (ch === ";") {
      if (atual.trim()) comandos.push(atual.trim());
      atual = "";
    } else atual += ch;
  }
  if (atual.trim()) comandos.push(atual.trim());
  return comandos;
}

/** Aplica, em ordem, as mudanças que faltam. Devolve os nomes aplicadas agora. */
export async function garantirMigracoes(db: D1Database): Promise<string[]> {
  await db
    .prepare("CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)")
    .run();
  const { results } = await db.prepare("SELECT name FROM d1_migrations").all<{ name: string }>();
  const feitas = new Set(results.map((r) => r.name));
  const aplicadas: string[] = [];
  for (const m of MIGRACOES) {
    if (feitas.has(m.nome)) continue;
    try {
      await db.batch([...dividirSql(m.sql).map((c) => db.prepare(c)), db.prepare("INSERT INTO d1_migrations (name) VALUES (?)").bind(m.nome)]);
    } catch (e) {
      // Outra visita ao mesmo tempo pode ter aplicado esta mudança: se ela já consta, segue; senão, é erro de verdade.
      const ja = await db.prepare("SELECT 1 FROM d1_migrations WHERE name = ?").bind(m.nome).first();
      if (!ja) throw new Error(`Mudança de banco ${m.nome} falhou: ${(e as Error).message}`);
      continue;
    }
    aplicadas.push(m.nome);
  }
  return aplicadas;
}

let pronto: Promise<unknown> | null = null;
/** Uma vez por instância do servidor: garante o banco em dia antes de atender. Se falhar, tenta de novo na próxima. */
export function bancoEmDia(db: D1Database) {
  pronto ??= garantirMigracoes(db).catch((e) => {
    pronto = null;
    throw e;
  });
  return pronto;
}
