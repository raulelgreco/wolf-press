// Instala um site Wolf Press novo na Cloudflare, nesta pasta (uma cópia do núcleo):
//   pnpm instalar "Nome do site" [--dominio https://seusite.com.br] [--simular]
// Antes: `npx wrangler login` (feito por você). O roteiro nunca pede nem guarda senha.
// Passos: cria o banco (D1) e o espaço de arquivos (R2), ajusta o wrangler.jsonc, aplica as mudanças de banco,
// publica, grava os segredos KEK e CODIGO_INSTALACAO e mostra o código para o assistente /instalar.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { ajustarWrangler, enderecoWorkers, idD1, nomeTecnico, novoSegredo } from "./instalador.mjs";

const args = process.argv.slice(2);
const simular = args.includes("--simular");
const iDom = args.indexOf("--dominio");
const dominio = iDom >= 0 ? args[iDom + 1] : "";
const nomeSite = args.find((a, i) => !a.startsWith("--") && !(iDom >= 0 && i === iDom + 1));
if (!nomeSite) {
  console.error('Uso: pnpm instalar "Nome do site" [--dominio https://seusite.com.br] [--simular]');
  process.exit(1);
}
if (dominio && !/^https:\/\/[a-z0-9.-]+$/i.test(dominio)) {
  console.error("O domínio precisa ser só o endereço com https://, sem barra no fim (ex.: https://seusite.com.br).");
  process.exit(1);
}
const nome = nomeTecnico(nomeSite);
const ARQ = "wrangler.jsonc";
const original = readFileSync(ARQ, "utf8");
if (!original.includes('"database_id": "00000000-0000-0000-0000-000000000000"')) {
  console.error("Esta pasta já tem um site instalado (o wrangler.jsonc já aponta para um banco). Use uma cópia nova do Wolf Press.");
  process.exit(1);
}

/** Roda o wrangler (ou só mostra, no modo --simular). `entrada` vai pelo teclado (segredos), nunca na linha de comando. */
function wrangler(lista, entrada) {
  const mostrar = `npx wrangler ${lista.join(" ")}`;
  console.log(`\n→ ${mostrar}`);
  if (simular) return "";
  const saida = execFileSync("npx", ["wrangler", ...lista], { encoding: "utf8", input: entrada, stdio: [entrada ? "pipe" : "inherit", "pipe", "inherit"] });
  process.stdout.write(saida);
  return saida;
}

const conta = simular ? "(simulação)" : execFileSync("npx", ["wrangler", "whoami"], { encoding: "utf8" });
console.log(conta);
if (!simular) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(`Criar o site "${nomeSite}" (nome técnico: ${nome}) na conta acima? Escreva sim para continuar: `);
  rl.close();
  if (r.trim().toLowerCase() !== "sim") process.exit(0);
}

const criado = wrangler(["d1", "create", nome]);
const d1Id = simular ? "11111111-1111-1111-1111-111111111111" : idD1(criado);
wrangler(["r2", "bucket", "create", `${nome}-midia`]);
let cfg = ajustarWrangler(original, { nome, d1Id, siteUrl: dominio || undefined });
if (!simular) writeFileSync(ARQ, cfg);
wrangler(["d1", "migrations", "apply", "DB", "--remote"]);
console.log("\n→ pnpm react-router build");
if (!simular) execFileSync("npx", ["react-router", "build"], { stdio: "inherit" });
let endereco = dominio || enderecoWorkers(wrangler(["deploy"])) || "";
if (!dominio && endereco) {
  // Sem domínio próprio: o endereço oficial é o *.workers.dev que a Cloudflare acabou de dar.
  cfg = ajustarWrangler(cfg, { siteUrl: endereco });
  if (!simular) writeFileSync(ARQ, cfg);
  wrangler(["deploy"]);
}
const codigo = novoSegredo("codigo");
wrangler(["secret", "put", "KEK"], novoSegredo("kek"));
wrangler(["secret", "put", "CODIGO_INSTALACAO"], codigo);

console.log(`
Pronto. Abra ${endereco || "o endereço do site"}/instalar e use este código de instalação:

    ${simular ? "(o código aparece aqui)" : codigo}

Guarde o código até terminar o assistente; depois dele, não serve para mais nada.${
  dominio ? "\nDomínio próprio: acrescente em wrangler.jsonc a rota { \"pattern\": \"seudominio\", \"custom_domain\": true } e rode `npx wrangler deploy`." : ""
}`);
