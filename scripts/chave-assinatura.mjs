// Cria a chave de assinatura das versões (uma vez só, no computador do dono):  pnpm chave-assinatura
// A chave privada fica cifrada com a sua senha em ~/.wolf-press/chave-assinatura.json (guarde uma cópia desse arquivo
// e da senha no gerenciador de senhas). A chave pública entra em worker/versoes.ts (CHAVES_PUBLICAS) para o commit.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { novaChave } from "./assinatura.mjs";
import { perguntarSenha } from "./senha-oculta.mjs";

const pasta = join(homedir(), ".wolf-press");
const arq = join(pasta, "chave-assinatura.json");
if (existsSync(arq)) {
  console.error(`Já existe uma chave em ${arq}. Para trocar de chave, veja "Trocar a chave" no README.`);
  process.exit(1);
}
const s1 = await perguntarSenha("Senha nova da chave de assinatura (12 caracteres ou mais): ");
const s2 = await perguntarSenha("Repita a senha: ");
if (s1 !== s2) {
  console.error("As senhas não conferem.");
  process.exit(1);
}
const { arquivo, publica } = await novaChave(s1);
mkdirSync(pasta, { recursive: true, mode: 0o700 });
writeFileSync(arq, JSON.stringify(arquivo, null, 2), { mode: 0o600 });
const v = "worker/versoes.ts";
const t = readFileSync(v, "utf8");
writeFileSync(v, t.replace(/export const CHAVES_PUBLICAS: string\[\] = \[([^\]]*)\];/, (_, l) => `export const CHAVES_PUBLICAS: string[] = [${l.trim() ? `${l.trim()}, ` : ""}"${publica}"];`));
console.log(`\nChave criada em ${arq} (só você lê).\nChave pública (já posta em ${v}): ${publica}\nGuarde o arquivo e a senha no seu gerenciador de senhas.`);
