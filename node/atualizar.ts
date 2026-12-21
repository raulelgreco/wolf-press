/**
 * Atualização pelo painel na tomada Node. Estrutura da instalação:
 *   servidor.js            arquivo de partida estável (node/partida.mjs); nunca muda numa atualização
 *   versoes/X.Y.Z/         cada versão (build/, migrations/, package.json)
 *   versoes/atual          número da versão em uso; versoes/anterior = a de antes (para voltar)
 *   dados/                 banco, imagens, segredos; dados/copias/ = cópias do banco antes de cada atualização
 * Passos: baixar → conferir tamanho e SHA-256 → copiar o banco → abrir a versão nova → apontar → pedir para religar.
 * As mudanças de banco rodam quando a versão nova liga (uma transação por mudança).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { unzipSync } from "fflate";
import type { BancoNode } from "./d1";

type Pacote = { arquivo: string; tamanho: number; sha256: string };

export async function aplicarPacote(o: { raiz: string; db: BancoNode; versao: string; pacote: Pacote; baixar: () => Promise<Uint8Array> }) {
  if (!/^\d+\.\d+\.\d+$/.test(o.versao)) throw new Error("Número de versão inválido");
  const bytes = await o.baixar();
  if (bytes.byteLength !== o.pacote.tamanho) throw new Error("O pacote baixado não tem o tamanho esperado");
  if (createHash("sha256").update(bytes).digest("hex") !== o.pacote.sha256) throw new Error("O SHA-256 do pacote não confere");

  const versoes = join(o.raiz, "versoes");
  const destino = resolve(versoes, o.versao);
  const prefixo = `versoes/${o.versao}/`;
  const temporaria = `${destino}.baixando`;
  rmSync(temporaria, { recursive: true, force: true });
  // Só o que é da versão; o arquivo de partida e o resto do pacote ficam de fora.
  const arquivos = Object.entries(unzipSync(bytes)).filter(([nome]) => nome.startsWith(prefixo) && !nome.endsWith("/"));
  for (const [nome] of arquivos) {
    const alvo = resolve(temporaria, nome.slice(prefixo.length));
    if (!alvo.startsWith(temporaria + sep)) throw new Error(`Arquivo fora da pasta da versão: ${nome}`);
  }
  if (!arquivos.length) throw new Error("O pacote não traz a versão anunciada");
  for (const [nome, conteudo] of arquivos) {
    const alvo = resolve(temporaria, nome.slice(prefixo.length));
    mkdirSync(dirname(alvo), { recursive: true });
    writeFileSync(alvo, conteudo);
  }
  rmSync(destino, { recursive: true, force: true });
  renameSync(temporaria, destino);

  // Cópia do banco (consistente mesmo com o site no ar) antes de trocar.
  const atual = existsSync(join(versoes, "atual")) ? readFileSync(join(versoes, "atual"), "utf8").trim() : "";
  const copias = join(o.raiz, "dados", "copias");
  mkdirSync(copias, { recursive: true });
  const nomeCopia = `wolf-press-${atual || "inicial"}-${new Date().toISOString().replace(/[:.]/g, "-")}.db`;
  o.db.sqlite.prepare("VACUUM INTO ?").run(join(copias, nomeCopia));

  if (atual) writeFileSync(join(versoes, "anterior"), atual);
  writeFileSync(join(versoes, "atual"), o.versao);
  // Passenger (cPanel) religa ao ver este arquivo; com pm2/systemd, o servidor sai e o gerenciador religa.
  mkdirSync(join(o.raiz, "tmp"), { recursive: true });
  writeFileSync(join(o.raiz, "tmp", "restart.txt"), new Date().toISOString());
}
