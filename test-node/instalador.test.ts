import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ajustarWrangler, enderecoWorkers, idD1, nomeTecnico, novoSegredo } from "../scripts/instalador.mjs";

describe("instalador da Cloudflare (partes sem rede)", () => {
  it("nome técnico do site: minúsculas, sem acento, hífens", () => {
    expect(nomeTecnico("Editora Ação & Livros!")).toBe("editora-acao-livros");
    expect(nomeTecnico("  --A--  ")).toBe("a");
    expect(() => nomeTecnico("!!!")).toThrow();
    expect(nomeTecnico("x".repeat(80)).length).toBeLessThanOrEqual(40);
  });

  it("ajusta o wrangler.jsonc do núcleo para o site, mantendo os comentários", () => {
    const original = readFileSync("wrangler.jsonc", "utf8");
    const novo = ajustarWrangler(original, {
      nome: "editora-x",
      d1Id: "11111111-2222-3333-4444-555555555555",
      siteUrl: "https://editora-x.conta.workers.dev",
    });
    expect(novo).toContain('"name": "editora-x"');
    expect(novo).toContain('"database_name": "editora-x"');
    expect(novo).toContain('"database_id": "11111111-2222-3333-4444-555555555555"');
    expect(novo).toContain('"bucket_name": "editora-x-midia"');
    expect(novo).toContain('"SITE_URL": "https://editora-x.conta.workers.dev"');
    expect(novo).toContain('"ADMIN_EMAIL": ""');
    expect(novo).toContain("// A cada 10 minutos"); // comentários continuam
    // A cópia local de teste continua com o id de mentira.
    expect(novo).toContain('"preview_database_id": "00000000-0000-0000-0000-000000000000"');
    // Aplicar de novo (ex.: só trocar o endereço) funciona.
    expect(ajustarWrangler(novo, { siteUrl: "https://editora.com.br" })).toContain('"SITE_URL": "https://editora.com.br"');
  });

  it("lê o id do banco e o endereço do site na saída do wrangler", () => {
    expect(idD1('{\n  "d1_databases": [\n    {\n      "binding": "DB",\n      "database_name": "x",\n      "database_id": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"\n    }\n  ]\n}')).toBe(
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    );
    expect(idD1('database_id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"')).toBe("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(() => idD1("nada")).toThrow();
    expect(enderecoWorkers("Deployed editora-x triggers\n  https://editora-x.minha-conta.workers.dev\n")).toBe("https://editora-x.minha-conta.workers.dev");
    expect(enderecoWorkers("sem endereço")).toBeNull();
  });

  it("segredos novos: 32 bytes em base64 (KEK) e código de instalação legível", () => {
    const kek = novoSegredo("kek");
    expect(Buffer.from(kek, "base64").length).toBe(32);
    const codigo = novoSegredo("codigo");
    expect(codigo).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(novoSegredo("codigo")).not.toBe(codigo);
  });

  it("modo --simular mostra os passos e não mexe em nada", () => {
    const antes = readFileSync("wrangler.jsonc", "utf8");
    const saida = execFileSync(process.execPath, ["scripts/instalar-cloudflare.mjs", "Editora Teste", "--simular"], { encoding: "utf8" });
    for (const passo of ["d1 create editora-teste", "r2 bucket create editora-teste-midia", "d1 migrations apply DB --remote", "deploy", "secret put KEK", "secret put CODIGO_INSTALACAO"])
      expect(saida).toContain(passo);
    expect(readFileSync("wrangler.jsonc", "utf8")).toBe(antes);
  });
});
