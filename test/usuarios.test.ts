import { applyD1Migrations, SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { entrar } from "../worker/usuarios";

const ORIGIN = "https://site.test";
let ipN = 10;
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": `9.9.9.${ipN++}`, ...init.headers },
  });
const login = (email: string, password: string) => api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
const cookieDe = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
const SENHA = "senha-de-teste-123";

describe("usuários no banco", () => {
  it("primeiro login com as variáveis antigas passa o administrador para a tabela", async () => {
    await applyD1Migrations(env.DB_VAZIO, env.TEST_SO_MIGRACOES);
    const db = env.DB_VAZIO;
    expect((await db.prepare("SELECT count(*) n FROM users").first<{ n: number }>())?.n).toBe(0);
    const falso = { ADMIN_EMAIL: "Admin@Teste.dev", ADMIN_PASSWORD_HASH: env.ADMIN_PASSWORD_HASH };
    expect(await entrar(db, falso, "admin@teste.dev", "errada")).toBeNull();
    expect((await db.prepare("SELECT count(*) n FROM users").first<{ n: number }>())?.n).toBe(0);
    const u = await entrar(db, falso, "ADMIN@teste.dev", SENHA);
    expect(u?.email).toBe("admin@teste.dev");
    const linha = await db.prepare("SELECT email, password_hash, papel FROM users").first<Record<string, string>>();
    expect(linha).toEqual({ email: "admin@teste.dev", password_hash: env.ADMIN_PASSWORD_HASH, papel: "admin" });
    // Com alguém na tabela, as variáveis deixam de valer (mesmo que mudem).
    expect(await entrar(db, { ADMIN_EMAIL: "outro@teste.dev", ADMIN_PASSWORD_HASH: env.ADMIN_PASSWORD_HASH }, "outro@teste.dev", SENHA)).toBeNull();
    expect((await entrar(db, {}, "admin@teste.dev", SENHA))?.email).toBe("admin@teste.dev");
  });

  it("sem usuários e sem variáveis, ninguém entra", async () => {
    await env.DB_VAZIO.prepare("DELETE FROM users").run();
    expect(await entrar(env.DB_VAZIO, {}, "admin@teste.dev", SENHA)).toBeNull();
    expect(await entrar(env.DB_VAZIO, { ADMIN_EMAIL: "admin@teste.dev" }, "admin@teste.dev", SENHA)).toBeNull();
  });

  it("login pelo site, /auth/me com o e-mail do usuário e troca de senha", async () => {
    const r = await login("admin@teste.dev", SENHA);
    expect(r.status).toBe(200);
    const cookie = cookieDe(r);
    const outra = cookieDe(await login("admin@teste.dev", SENHA));
    expect(await (await api("/auth/me", { headers: { cookie } })).json()).toEqual({ admin: true, papel: "admin", email: "admin@teste.dev" });

    const trocar = (atual: string, nova: string, c = cookie) => api("/admin/senha", { method: "PUT", headers: { cookie: c }, body: JSON.stringify({ atual, nova }) });
    expect((await api("/admin/senha", { method: "PUT", body: JSON.stringify({ atual: SENHA, nova: "x".repeat(12) }) })).status).toBe(401);
    expect((await trocar("errada-errada", "uma-senha-nova-boa")).status).toBe(400);
    expect((await trocar(SENHA, "curta")).status).toBe(400);
    expect((await trocar(SENHA, "uma-senha-nova-boa")).status).toBe(200);

    // A sessão de quem trocou continua; as outras saem.
    expect(await (await api("/auth/me", { headers: { cookie } })).json()).toMatchObject({ admin: true });
    expect(await (await api("/auth/me", { headers: { cookie: outra } })).json()).toEqual({ admin: false });
    expect((await login("admin@teste.dev", SENHA)).status).toBe(401);
    expect((await login("admin@teste.dev", "uma-senha-nova-boa")).status).toBe(200);
    // Volta a senha de teste para os outros testes deste arquivo.
    expect((await trocar("uma-senha-nova-boa", SENHA)).status).toBe(200);
  });
});
