import { describe, expect, it } from "vitest";
import { abrirBanco, aplicarMigracoes } from "../node/d1";

describe("banco do Node imita o D1", () => {
  it("aplica todas as migrações uma vez só e grava em d1_migrations", async () => {
    const db = abrirBanco(":memory:");
    const feitas = await aplicarMigracoes(db, "migrations");
    expect(feitas.length).toBeGreaterThan(20);
    expect(await aplicarMigracoes(db, "migrations")).toEqual([]);
    const n = await db.prepare("SELECT count(*) AS n FROM d1_migrations").first<{ n: number }>();
    expect(n?.n).toBe(feitas.length);
    const pags = await db.prepare("SELECT slug FROM paginas").all<{ slug: string }>();
    expect(pags.results.map((r) => r.slug)).toEqual(["privacidade"]);
  });

  it("prepare/bind/first/all/run/raw e batch numa transação", async () => {
    const db = abrirBanco(":memory:");
    await db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY, nome TEXT UNIQUE)");
    const r = await db.prepare("INSERT INTO t (nome) VALUES (?), (?)").bind("a", "b").run();
    expect(r.meta.changes).toBe(2);
    expect(await db.prepare("SELECT nome FROM t WHERE nome = ?1").bind("b").first<{ nome: string }>()).toEqual({ nome: "b" });
    expect(await db.prepare("SELECT nome FROM t WHERE id = 99").first()).toBeNull();
    expect(await db.prepare("SELECT nome FROM t ORDER BY id").first("nome")).toBe("a");
    expect(await db.prepare("SELECT id, nome FROM t ORDER BY id").raw()).toEqual([[1, "a"], [2, "b"]]);
    // batch: tudo ou nada
    await expect(db.batch([db.prepare("INSERT INTO t (nome) VALUES ('c')"), db.prepare("INSERT INTO t (nome) VALUES ('a')")])).rejects.toThrow();
    expect((await db.prepare("SELECT count(*) AS n FROM t").first<{ n: number }>())?.n).toBe(2);
    const res = await db.batch([db.prepare("INSERT INTO t (nome) VALUES ('c')"), db.prepare("SELECT nome FROM t ORDER BY id")]);
    expect(res[1]?.results).toEqual([{ nome: "a" }, { nome: "b" }, { nome: "c" }]);
  });
});
