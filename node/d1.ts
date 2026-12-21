/**
 * Banco da tomada Node: imita a parte do D1 que o servidor usa (prepare/bind/first/all/run/raw, batch, exec)
 * sobre o SQLite embutido do Node (node:sqlite, Node 22.13+). As consultas do servidor não mudam.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

type Linha = Record<string, unknown>;

/** O SQLite do Node não liga "?1, ?2" a uma lista: troca por "?" e repete os valores na ordem em que aparecem. */
function numerados(sql: string): { sql: string; ordem: number[] | null } {
  if (!/\?\d/.test(sql)) return { sql, ordem: null };
  const ordem: number[] = [];
  let out = "";
  let aspas: string | null = null;
  let auto = 0;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (aspas) {
      out += ch;
      if (ch === aspas) aspas = null;
    } else if (ch === "'" || ch === '"') {
      aspas = ch;
      out += ch;
    } else if (ch === "?") {
      const m = /^\d+/.exec(sql.slice(i + 1));
      ordem.push(m ? Number(m[0]) - 1 : auto++);
      out += "?";
      if (m) i += m[0].length;
    } else out += ch;
  }
  return { sql: out, ordem };
}
const valor = (v: unknown): SQLInputValue => (v === undefined ? null : typeof v === "boolean" ? Number(v) : (v as SQLInputValue));

export class Consulta {
  private readonly convertido: { sql: string; ordem: number[] | null };
  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
    private readonly args: unknown[] = [],
  ) {
    this.convertido = numerados(sql);
  }
  bind(...args: unknown[]) {
    return new Consulta(this.db, this.sql, args);
  }
  private stmt() {
    return this.db.prepare(this.convertido.sql);
  }
  private params() {
    const o = this.convertido.ordem;
    return (o ? o.map((i) => this.args[i]) : this.args).map(valor);
  }
  async first<T = Linha>(coluna?: string): Promise<T | null> {
    const l = this.stmt().get(...this.params()) as Linha | undefined;
    if (!l) return null;
    return (coluna ? (l[coluna] ?? null) : l) as T;
  }
  async all<T = Linha>() {
    return this.todas<T>();
  }
  todas<T = Linha>() {
    const results = this.stmt().all(...this.params()) as T[];
    return { results, success: true, meta: { changes: 0 } };
  }
  async run() {
    return this.rodar();
  }
  rodar() {
    const st = this.stmt();
    // Consulta que devolve linhas (SELECT, ... RETURNING) também pode ir por run, como no D1.
    if (/^\s*(select|with|pragma)\b|\breturning\b/i.test(this.sql)) return this.todas();
    const r = st.run(...this.params());
    return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async raw<T = unknown[]>(): Promise<T[]> {
    return (this.stmt().all(...this.params()) as Linha[]).map((l) => Object.values(l) as T);
  }
}

export class BancoNode {
  constructor(readonly sqlite: DatabaseSync) {}
  prepare(sql: string) {
    return new Consulta(this.sqlite, sql);
  }
  /** Tudo ou nada, como o batch do D1. */
  async batch(consultas: Consulta[]) {
    this.sqlite.exec("BEGIN");
    try {
      const r = consultas.map((c) => c.rodar());
      this.sqlite.exec("COMMIT");
      return r;
    } catch (e) {
      this.sqlite.exec("ROLLBACK");
      throw e;
    }
  }
  async exec(sql: string) {
    this.sqlite.exec(sql);
    return { count: 1, duration: 0 };
  }
}

export function abrirBanco(arquivo: string): BancoNode {
  const sqlite = new DatabaseSync(arquivo);
  sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  return new BancoNode(sqlite);
}

/** Aplica as migrações que faltam, na ordem, gravando em d1_migrations (a mesma tabela do Wrangler). */
export async function aplicarMigracoes(db: BancoNode, pasta: string): Promise<string[]> {
  db.sqlite.exec(
    "CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)",
  );
  const feitas = new Set((db.sqlite.prepare("SELECT name FROM d1_migrations").all() as { name: string }[]).map((r) => r.name));
  const novas = readdirSync(pasta).filter((n) => n.endsWith(".sql") && !feitas.has(n)).sort();
  for (const nome of novas) {
    db.sqlite.exec("BEGIN");
    try {
      db.sqlite.exec(readFileSync(join(pasta, nome), "utf8"));
      db.sqlite.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(nome);
      db.sqlite.exec("COMMIT");
    } catch (e) {
      db.sqlite.exec("ROLLBACK");
      throw new Error(`Mudança de banco ${nome} falhou: ${(e as Error).message}`);
    }
  }
  return novas;
}
