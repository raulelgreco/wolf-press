// Arquivo de partida estável da tomada Node (vai no pacote como servidor.js e NUNCA muda numa atualização).
// Liga a versão de versoes/atual; se ela quebrar ao ligar ou não ficar pronta a tempo, volta para versoes/anterior
// e sai com erro, para o gerenciador (Passenger do cPanel, pm2, systemd) religar já na versão anterior.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = process.env.WOLF_RAIZ || dirname(fileURLToPath(import.meta.url));
process.env.WOLF_RAIZ = raiz;
process.env.WOLF_DADOS ||= join(raiz, "dados");
const ler = (n) => (existsSync(join(raiz, "versoes", n)) ? readFileSync(join(raiz, "versoes", n), "utf8").trim() : "");
const atual = ler("atual");
const anterior = ler("anterior");
if (!/^\d+\.\d+\.\d+$/.test(atual)) {
  console.error("Wolf Press: versoes/atual não indica uma versão.");
  process.exit(1);
}

function voltar(motivo) {
  console.error(`Wolf Press ${atual} não ligou (${motivo}).`);
  if (anterior && anterior !== atual) {
    console.error(`Wolf Press: voltando para a ${anterior}.`);
    writeFileSync(join(raiz, "versoes", "atual"), anterior);
    rmSync(join(raiz, "versoes", "anterior"), { force: true });
  }
  process.exit(1);
}

let pronto = false;
// O servidor chama isto quando começa a escutar (node/servidor.ts).
globalThis.__wolfPressLigado = () => {
  pronto = true;
};
const espera = Number(process.env.WOLF_ESPERA_MS) || 30_000;
setTimeout(() => !pronto && voltar("não ficou pronta a tempo"), espera).unref();
try {
  await import(pathToFileURL(join(raiz, "versoes", atual, "build", "node", "servidor.mjs")).href);
} catch (e) {
  voltar(e instanceof Error ? e.message : String(e));
}
