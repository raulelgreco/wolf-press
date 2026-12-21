import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { dividirSql, garantirMigracoes, MIGRACOES } from "../worker/migracoes";

const esquema = async (db: D1Database) =>
  (await db.prepare("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' AND name != 'd1_migrations' ORDER BY name").all()).results;

describe("mudanças de banco aplicadas pelo próprio site", () => {
  it("as embutidas no servidor são exatamente as da pasta migrations (rode pnpm build se falhar)", () => {
    expect(MIGRACOES.map((m) => m.nome)).toEqual(env.TEST_SO_MIGRACOES.map((m) => m.name));
  });

  it("divide o SQL em comandos, ignorando comentários e respeitando textos", () => {
    expect(dividirSql("-- oi; tchau\nCREATE TABLE a (x); INSERT INTO a VALUES ('a;b -- c');\n\n-- fim")).toEqual(["CREATE TABLE a (x)", "INSERT INTO a VALUES ('a;b -- c')"]);
  });

  it("banco vazio fica igual ao preparado pelo wrangler; de novo não faz nada", async () => {
    const feitas = await garantirMigracoes(env.DB_VAZIO);
    expect(feitas).toHaveLength(MIGRACOES.length);
    expect(await esquema(env.DB_VAZIO)).toEqual(await esquema(env.DB));
    expect(await garantirMigracoes(env.DB_VAZIO)).toEqual([]);
    // Banco já preparado pelo wrangler (mesma tabela d1_migrations): nada a fazer.
    expect(await garantirMigracoes(env.DB)).toEqual([]);
  });
});
