// Montagem dos pacotes de uma versão (testado em test-node/pacotes.test.ts).
import { createHash } from "node:crypto";
import { zipSync } from "fflate";

/** Zip (compressão normal) de { caminho: bytes }. */
export const montarZip = (arquivos) => zipSync(arquivos, { level: 6 });

/** Nome, tamanho e SHA-256 do pacote, como vão no versao.json. */
export const resumoDoPacote = (arquivo, bytes) => ({ arquivo, tamanho: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") });

/** O que entra no pacote Node: o site montado, o servidor, as mudanças de banco e o básico. Nunca dados/segredos. */
export const arquivosDoPacoteNode = (todos) =>
  todos.filter((f) => /^(build\/client\/|build\/node\/|migrations\/[^/]+\.sql$)/.test(f) || ["package.json", "README.md", "LICENSE"].includes(f));
