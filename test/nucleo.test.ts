import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Só as migrações, sem a semente dos testes: é o banco com que um site novo nasce.
describe("banco de um site novo", () => {
  it("nasce vazio e neutro: só a página de privacidade, autor Redação, nada do primeiro site", async () => {
    await applyD1Migrations(env.DB_VAZIO, env.TEST_SO_MIGRACOES);
    const db = env.DB_VAZIO;
    const paginas = (await db.prepare("SELECT slug FROM paginas").all<{ slug: string }>()).results.map((r) => r.slug);
    expect(paginas).toEqual(["privacidade"]);
    expect((await db.prepare("SELECT name FROM authors WHERE is_default = 1").first<{ name: string }>())?.name).toBe("Redação");
    expect((await db.prepare("SELECT count(*) n FROM redirecionamentos").first<{ n: number }>())?.n).toBe(0);
    const config = (await db.prepare("SELECT key FROM config").all<{ key: string }>()).results.map((r) => r.key);
    expect(config).toEqual([]);
    const site = JSON.parse((await db.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>())!.data);
    expect(site.name).toBe("Meu site");
    const tudo = [];
    for (const t of ["pages", "paginas", "authors", "config", "translations", "items", "posts"])
      tudo.push(JSON.stringify((await db.prepare(`SELECT * FROM ${t}`).all()).results));
    expect(tudo.join("\n")).not.toMatch(/raul|greco|reflex|palestra/i);
  });
});
