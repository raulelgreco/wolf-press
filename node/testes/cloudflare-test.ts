/** Substituto de "cloudflare:test" para rodar a suíte de test/ no Node: SELF e applyD1Migrations. */
import worker from "../../worker/index";
import type { BancoNode } from "../d1";
import { env } from "./cloudflare-workers";

export { env };

export const SELF = {
  async fetch(input: RequestInfo | URL, init?: RequestInit) {
    const pendentes: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void pendentes.push(p), passThroughOnException() {}, props: {} };
    let req = new Request(input, init);
    // Pela rede (como no workerd e no navegador), o corpo chega com o tamanho declarado.
    // Corpo em fluxo (ReadableStream) segue sem tamanho; tamanho declarado pelo próprio teste fica como está.
    const fluxo = typeof init?.body === "object" && init.body instanceof ReadableStream;
    if (req.body && !fluxo && !req.headers.has("content-length")) {
      const corpo = await req.arrayBuffer();
      const h = new Headers(req.headers);
      h.set("content-length", String(corpo.byteLength));
      req = new Request(req.url, { method: req.method, headers: h, body: corpo });
    }
    const r = await worker.fetch(req, env, ctx as unknown as ExecutionContext);
    // As tarefas de fundo terminam antes de o teste seguir (no workerd elas também rodam até o fim).
    await Promise.allSettled(pendentes);
    return r;
  },
};

export async function applyD1Migrations(db: D1Database, migracoes: { name: string; queries: string[] }[]) {
  const s = (db as unknown as BancoNode).sqlite;
  s.exec("CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
  const feitas = new Set((s.prepare("SELECT name FROM d1_migrations").all() as { name: string }[]).map((r) => r.name));
  for (const m of migracoes) {
    if (feitas.has(m.name)) continue;
    s.exec("BEGIN");
    try {
      for (const q of m.queries) s.exec(q);
      s.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(m.name);
      s.exec("COMMIT");
    } catch (e) {
      s.exec("ROLLBACK");
      throw e;
    }
  }
}
