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
  it("pacote Node: servidor.js estável na raiz e a versão em versoes/X.Y.Z; nunca dados nem segredos", () => {
    const mapa = arquivosDoPacoteNode("1.0.0", ["build/client/index.html", "build/node/servidor.mjs", "migrations/0001_init.sql", "package.json", "dados/segredos.json", ".dev.vars", "node_modules/x/y.js", "README.md", "LICENSE"]);
    expect(Object.fromEntries(mapa)).toEqual({
      "servidor.js": "node/partida.mjs",
      "versoes/1.0.0/build/client/index.html": "build/client/index.html",
      "versoes/1.0.0/build/node/servidor.mjs": "build/node/servidor.mjs",
      "versoes/1.0.0/migrations/0001_init.sql": "migrations/0001_init.sql",
      "versoes/1.0.0/package.json": "package.json",
      "README.md": "README.md",
      "LICENSE": "LICENSE",
    });
  });
});
