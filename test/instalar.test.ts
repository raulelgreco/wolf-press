import { applyD1Migrations, SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { instalacaoPendente, instalar } from "../worker/instalar";
import { entrar } from "../worker/usuarios";

const ORIGIN = "https://site.test";
const CODIGO = "codigo-de-instalacao-teste";
const DADOS = {
  codigo: CODIGO,
  nome: "Editora Exemplo",
  slogan: "Livros que ficam",
  email: "Dona@Exemplo.com",
  senha: "uma-senha-bem-longa",
  idiomas: ["en", "es"] as ("en" | "es")[],
  tema: "00000000-0000-4000-8000-000000000301" as string | null,
};

describe("assistente de instalação", () => {
  it("site novo: pendente até criar o administrador; depois nunca mais", async () => {
    await applyD1Migrations(env.DB_VAZIO, env.TEST_SO_MIGRACOES);
    const e = { DB: env.DB_VAZIO, CODIGO_INSTALACAO: CODIGO };
    expect(await instalacaoPendente(e)).toBe(true);
    // Com o administrador nas variáveis antigas, não há o que instalar.
    expect(await instalacaoPendente({ ...e, ADMIN_EMAIL: "a@b.c", ADMIN_PASSWORD_HASH: "x" })).toBe(false);

    expect(await instalar(e, { ...DADOS, codigo: "errado" })).toEqual({ erro: "codigo" });
    expect(await instalar({ DB: env.DB_VAZIO }, DADOS)).toEqual({ erro: "sem-codigo" });
    expect(await instalacaoPendente(e)).toBe(true);

    expect(await instalar(e, DADOS)).toEqual({ ok: true });
    expect(await instalacaoPendente(e)).toBe(false);
    expect((await entrar(env.DB_VAZIO, {}, "dona@exemplo.com", DADOS.senha))?.email).toBe("dona@exemplo.com");
    const site = JSON.parse((await env.DB_VAZIO.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>())!.data);
    expect(site).toMatchObject({ name: "Editora Exemplo", tagline: "Livros que ficam" });
    const cfg = Object.fromEntries(
      (await env.DB_VAZIO.prepare("SELECT key, data FROM config").all<{ key: string; data: string }>()).results.map((r) => [r.key, JSON.parse(r.data)]),
    );
    expect(cfg.idiomas).toEqual({ ativos: ["en", "es"] });
    expect(cfg.aparencia.cores.mar).toBe("#8a3b2b"); // cores do tema pronto "Clássico"

    // Segunda tentativa (mesmo com o código certo) não cria outro administrador.
    expect(await instalar(e, { ...DADOS, email: "intruso@x.com" })).toEqual({ erro: "ja-instalado" });
    expect((await env.DB_VAZIO.prepare("SELECT count(*) n FROM users").first<{ n: number }>())?.n).toBe(1);
  });

  it("tema que não é pronto é recusado; sem tema mantém as cores padrão", async () => {
    await env.DB_VAZIO.prepare("DELETE FROM users").run();
    const e = { DB: env.DB_VAZIO, CODIGO_INSTALACAO: CODIGO };
    expect(await instalar(e, { ...DADOS, tema: "11111111-1111-4111-8111-111111111111" })).toEqual({ erro: "tema" });
    expect(await instalar(e, { ...DADOS, tema: null })).toEqual({ ok: true });
  });

  it("pela API: site já instalado diz que não está pendente e recusa com 404", async () => {
    expect(await (await SELF.fetch(`${ORIGIN}/api/instalar`)).json()).toMatchObject({ pendente: false });
    const r = await SELF.fetch(`${ORIGIN}/api/instalar`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify(DADOS),
    });
    expect(r.status).toBe(404);
  });
});
