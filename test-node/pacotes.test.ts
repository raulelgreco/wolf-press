import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { arquivosDoPacoteNode, montarZip, resumoDoPacote } from "../scripts/pacotes.mjs";

describe("pacotes de versão", () => {
  it("zip com os arquivos pedidos e resumo com tamanho e SHA-256", () => {
    const zip = montarZip({ "a/b.txt": new TextEncoder().encode("oi"), "c.txt": new Uint8Array([1, 2]) });
    expect(Object.keys(unzipSync(zip)).sort()).toEqual(["a/b.txt", "c.txt"]);
    const r = resumoDoPacote("wolf-press-1.0.0-node.zip", zip);
    expect(r).toEqual({ arquivo: "wolf-press-1.0.0-node.zip", tamanho: zip.byteLength, sha256: createHash("sha256").update(zip).digest("hex") });
  });
  it("pacote Node leva build, migrações e package.json, e nunca dados nem segredos", () => {
    const lista = arquivosDoPacoteNode(["build/client/index.html", "build/node/servidor.mjs", "migrations/0001_init.sql", "package.json", "dados/segredos.json", ".dev.vars", "node_modules/x/y.js", "README.md", "LICENSE"]);
    expect(lista.sort()).toEqual(["LICENSE", "README.md", "build/client/index.html", "build/node/servidor.mjs", "migrations/0001_init.sql", "package.json"]);
  });
});
