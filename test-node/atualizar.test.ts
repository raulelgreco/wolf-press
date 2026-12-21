import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { aplicarPacote } from "../node/atualizar";
import { abrirBanco } from "../node/d1";

const raiz = mkdtempSync(join(tmpdir(), "wp-atual-"));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));
const t = (s: string) => new TextEncoder().encode(s);

function pacote(arquivos: Record<string, Uint8Array>) {
  const zip = zipSync(arquivos);
  return { zip, info: { arquivo: "wolf-press-1.0.0-node.zip", tamanho: zip.byteLength, sha256: createHash("sha256").update(zip).digest("hex") } };
}

describe("atualização no Node", () => {
  mkdirSync(join(raiz, "versoes", "0.9.0"), { recursive: true });
  writeFileSync(join(raiz, "versoes", "atual"), "0.9.0");
  mkdirSync(join(raiz, "dados"));
  const db = abrirBanco(join(raiz, "dados", "wolf-press.db"));
  db.sqlite.exec("CREATE TABLE x (a); INSERT INTO x VALUES (42);");

  it("pacote com tamanho ou SHA-256 errado é recusado sem mexer em nada", async () => {
    const { zip, info } = pacote({ "versoes/1.0.0/package.json": t("{}") });
    await expect(aplicarPacote({ raiz, db, versao: "1.0.0", pacote: { ...info, sha256: "0".repeat(64) }, baixar: async () => zip })).rejects.toThrow(/SHA-256/);
    await expect(aplicarPacote({ raiz, db, versao: "1.0.0", pacote: { ...info, tamanho: 1 }, baixar: async () => zip })).rejects.toThrow(/tamanho/);
    expect(existsSync(join(raiz, "versoes", "1.0.0"))).toBe(false);
    expect(readFileSync(join(raiz, "versoes", "atual"), "utf8")).toBe("0.9.0");
  });

  it("arquivo que tenta sair da pasta da versão é recusado", async () => {
    const { zip, info } = pacote({ "versoes/1.0.0/../../fora.txt": t("x") });
    await expect(aplicarPacote({ raiz, db, versao: "1.0.0", pacote: info, baixar: async () => zip })).rejects.toThrow(/fora/);
    expect(existsSync(join(raiz, "fora.txt"))).toBe(false);
  });

  it("pacote certo: copia o banco, abre a versão nova e aponta para ela, guardando a anterior", async () => {
    const { zip, info } = pacote({ "versoes/1.0.0/package.json": t('{"version":"1.0.0"}'), "versoes/1.0.0/build/node/servidor.mjs": t("//"), "servidor.js": t("ignorado") });
    await aplicarPacote({ raiz, db, versao: "1.0.0", pacote: info, baixar: async () => zip });
    expect(readFileSync(join(raiz, "versoes", "1.0.0", "package.json"), "utf8")).toContain("1.0.0");
    expect(readFileSync(join(raiz, "versoes", "atual"), "utf8")).toBe("1.0.0");
    expect(readFileSync(join(raiz, "versoes", "anterior"), "utf8")).toBe("0.9.0");
    expect(existsSync(join(raiz, "servidor.js"))).toBe(false); // o arquivo de partida nunca é trocado
    const copias = readdirSync(join(raiz, "dados", "copias"));
    expect(copias).toHaveLength(1);
    const copia = abrirBanco(join(raiz, "dados", "copias", copias[0]!));
    expect(await copia.prepare("SELECT a FROM x").first("a")).toBe(42);
    expect(existsSync(join(raiz, "tmp", "restart.txt"))).toBe(true); // avisa a hospedagem (Passenger) para religar
  });
});
