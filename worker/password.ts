/**
 * Hash de senha com PBKDF2-SHA256 do WebCrypto (ADR-012). Sem dependência externa.
 * 100 000 iterações = máximo aceito pelo runtime de produção da Cloudflare (o workerd local aceita mais: não confie nele).
 * Formato versionado: pbkdf2_sha256$<iterações>$<salt b64url>$<hash b64url>, para recalcular quando os parâmetros mudarem.
 */
import { deB64url } from "./b64";

export const PBKDF2_ITERATIONS = 100_000;
const enc = new TextEncoder();

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, [
    "deriveBits",
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256),
  );
}

/** Comparação em tempo constante (o tamanho do hash é fixo e público). */
function equal(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iter, salt, hash] = stored.split("$");
  const iterations = Number(iter);
  if (
    scheme !== "pbkdf2_sha256" ||
    !salt ||
    !hash ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > PBKDF2_ITERATIONS
  )
    return false;
  return equal(await derive(password, deB64url(salt), iterations), deB64url(hash));
}


/** Hash novo no formato acima (o mesmo que scripts/hash-password.mjs gera). */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(await derive(password, salt, PBKDF2_ITERATIONS))}`;
}

/** Hash fixo usado quando o e-mail não existe, para o login levar o mesmo tempo (anti-enumeração). */
export const DUMMY_HASH =
  "pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
