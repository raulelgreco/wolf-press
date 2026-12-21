// Chave de assinatura das versões (Ed25519). A chave privada fica cifrada com a senha do dono (scrypt + AES-256-GCM)
// num arquivo fora do repositório; a pública vai para worker/versoes.ts. Testado em test-node/assinatura.test.ts.
import { createCipheriv, createDecipheriv, generateKeyPairSync, createPrivateKey, randomBytes, scryptSync, sign } from "node:crypto";

const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

/** Cria o par de chaves. Devolve o conteúdo do arquivo (privada cifrada) e a chave pública em base64 (32 bytes). */
export async function novaChave(senha) {
  if (senha.length < 12) throw new Error("A senha da chave precisa de 12 caracteres ou mais.");
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const der = privateKey.export({ type: "pkcs8", format: "der" });
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", scryptSync(senha.normalize("NFKC"), sal, 32, SCRYPT), iv);
  const cifrada = Buffer.concat([c.update(der), c.final()]);
  const publica = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("base64");
  const arquivo = { formato: "wolf-press-chave-1", publica, sal: sal.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), chave: cifrada.toString("base64") };
  return { arquivo, publica };
}

/** Abre a chave privada com a senha (erro claro se a senha não conferir). */
export async function abrirChave(arquivo, senha) {
  try {
    const d = createDecipheriv("aes-256-gcm", scryptSync(senha.normalize("NFKC"), Buffer.from(arquivo.sal, "base64"), 32, SCRYPT), Buffer.from(arquivo.iv, "base64"));
    d.setAuthTag(Buffer.from(arquivo.tag, "base64"));
    const der = Buffer.concat([d.update(Buffer.from(arquivo.chave, "base64")), d.final()]);
    return createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  } catch {
    throw new Error("Senha da chave de assinatura incorreta.");
  }
}

/** Assinatura Ed25519 do texto, em base64. */
export async function assinarTexto(privada, texto) {
  return sign(null, Buffer.from(texto, "utf8"), privada).toString("base64");
}
