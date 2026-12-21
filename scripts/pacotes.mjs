// Montagem dos pacotes de uma versão (testado em test-node/pacotes.test.ts).
import { createHash } from "node:crypto";
import { zipSync } from "fflate";

/** Zip (compressão normal) de { caminho: bytes }. */
export const montarZip = (arquivos) => zipSync(arquivos, { level: 6 });

/** Nome, tamanho e SHA-256 do pacote, como vão no versao.json. */
export const resumoDoPacote = (arquivo, bytes) => ({ arquivo, tamanho: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") });

/**
 * Pacote Node: [caminho no zip, arquivo de origem]. Na raiz, o servidor.js estável (node/partida.mjs) e o básico;
 * a versão em versoes/X.Y.Z (site montado, servidor, mudanças de banco, package.json). Nunca dados nem segredos.
 */
export function arquivosDoPacoteNode(versao, todos) {
  const daVersao = todos.filter((f) => /^(build\/client\/|build\/node\/|migrations\/[^/]+\.sql$)/.test(f) || f === "package.json");
  return [
    ["servidor.js", "node/partida.mjs"],
    ...daVersao.map((f) => [`versoes/${versao}/${f}`, f]),
    ...["README.md", "LICENSE"].filter((f) => todos.includes(f)).map((f) => [f, f]),
  ];
}
