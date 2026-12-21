// Partes do instalador da Cloudflare que não falam com a rede (testadas em test-node/instalador.test.ts).
import { randomBytes } from "node:crypto";

/** Nome técnico (Worker, banco, espaço de arquivos): minúsculas, sem acento, só letras, números e hífen. */
export function nomeTecnico(nome) {
  const n = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  if (!n) throw new Error("Escolha um nome com letras ou números.");
  return n;
}

/** Troca o valor de "chave": "..." (uma única ocorrência), mantendo o resto do arquivo e os comentários. */
function trocar(texto, chave, valor) {
  const re = new RegExp(`("${chave}"\\s*:\\s*)"[^"]*"`, "g");
  const achados = texto.match(re)?.length ?? 0;
  if (achados !== 1) throw new Error(`wrangler.jsonc: esperava um "${chave}", achei ${achados}`);
  return texto.replace(re, `$1${JSON.stringify(valor)}`);
}

/** Ajusta o wrangler.jsonc para o site: nome, banco, espaço de arquivos e endereço. Só troca o que vier. */
export function ajustarWrangler(texto, { nome, d1Id, siteUrl } = {}) {
  let t = texto;
  if (nome) {
    t = trocar(t, "name", nome);
    t = trocar(t, "database_name", nome);
    t = trocar(t, "bucket_name", `${nome}-midia`);
    // O administrador vem do assistente /instalar (tabela users), não mais das variáveis.
    t = trocar(t, "ADMIN_EMAIL", "");
  }
  if (d1Id) t = trocar(t, "database_id", d1Id);
  if (siteUrl) t = trocar(t, "SITE_URL", siteUrl);
  return t;
}

/** Id do banco criado, na saída de `wrangler d1 create` (formato JSON ou TOML). */
export function idD1(saida) {
  const m = /database_id"?\s*[:=]\s*"([0-9a-f-]{36})"/.exec(saida);
  if (!m) throw new Error("Não achei o id do banco na resposta do wrangler.");
  return m[1];
}

/** Endereço *.workers.dev na saída de `wrangler deploy`. */
export function enderecoWorkers(saida) {
  return /https:\/\/[a-z0-9.-]+\.workers\.dev/.exec(saida)?.[0] ?? null;
}

/** KEK: 32 bytes em base64. Código de instalação: 12 bytes em base64url (16 letras, fácil de copiar). */
export function novoSegredo(tipo) {
  return tipo === "kek" ? randomBytes(32).toString("base64") : randomBytes(12).toString("base64url");
}
