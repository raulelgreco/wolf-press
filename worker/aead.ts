/**
 * AES-256-GCM para segredos guardados no D1 (chaves de IA do painel).
 * KEK em secret binding (KEK, base64 de 32 bytes). Formato: "v1.<iv>.<cifra>" em base64url.
 * O AAD amarra a cifra ao dono: copiar o valor para outra linha não decifra.
 */
import { b64url as b64u, deB64url as fromB64 } from "./b64";
const enc = new TextEncoder();

export async function importKek(base64: string | undefined): Promise<CryptoKey> {
  const raw = base64 ? fromB64(base64) : new Uint8Array();
  if (raw.length !== 32) throw new Error("KEK ausente ou inválida (precisa de 32 bytes em base64)");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(kek: CryptoKey, plaintext: Uint8Array<ArrayBuffer>, aad: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, kek, plaintext),
  );
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}

export async function open(kek: CryptoKey, sealed: string, aad: string): Promise<Uint8Array> {
  const [v, iv, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !ct) throw new Error("formato de cifra desconhecido");
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(iv), additionalData: enc.encode(aad) },
      kek,
      fromB64(ct),
    ),
  );
}
