// Gera o hash da senha do painel (mesmo formato de worker/password.ts).
// Uso: pnpm senha            → pergunta a senha e grava em .dev.vars (uso local)
// Site novo (ninguém entrou ainda): pnpm wrangler secret put ADMIN_PASSWORD_HASH  (cole o hash mostrado);
// no primeiro login o administrador passa para a tabela users e a senha se troca em Usuários → Seu perfil.
// Esqueceu a senha de um site que já tem usuário: use o comando SQL mostrado no fim.
import { webcrypto as crypto } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const b64url = (b) => Buffer.from(b).toString("base64url");
const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question("Nova senha do painel (mínimo 12 caracteres): ");
rl.close();
if (password.length < 12) {
  console.error("Senha curta demais.");
  process.exit(1);
}
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFKC")), "PBKDF2", false, [
  "deriveBits",
]);
const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100_000 }, key, 256);
const hash = `pbkdf2_sha256$100000$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;

const vars = existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8").replace(/^ADMIN_PASSWORD_HASH=.*\n?/m, "") : "";
writeFileSync(".dev.vars", `${vars}ADMIN_PASSWORD_HASH=${hash}\n`);
console.log("\nGravado em .dev.vars. Hash (para o segredo do site publicado):\n" + hash);
console.log(`\nSenha esquecida num site que já tem usuário:\npnpm wrangler d1 execute DB --remote --command "UPDATE users SET password_hash = '${hash}' WHERE email = 'SEU-EMAIL'"`);
