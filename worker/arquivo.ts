/**
 * Arquivos para baixar (repositório de materiais, Mídia). A extensão escolhe o tipo e os primeiros bytes
 * precisam confirmar: um "PDF" com HTML dentro é recusado. Nada de HTML, SVG ou programas.
 */
export const MAX_ARQUIVO_BYTES = 25 * 1024 * 1024;

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // OOXML, ODF e zip
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // .doc .xls .ppt antigos
const comeca = (b: Uint8Array, m: number[]) => b.length >= m.length && m.every((v, i) => b[i] === v);
const mp3 = (b: Uint8Array) => comeca(b, [0x49, 0x44, 0x33]) || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0);
const texto = (b: Uint8Array) => !b.includes(0);

const TIPOS: Record<string, { mime: string; confere: (b: Uint8Array) => boolean }> = {
  pdf: { mime: "application/pdf", confere: (b) => comeca(b, PDF) },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", confere: (b) => comeca(b, ZIP) },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", confere: (b) => comeca(b, ZIP) },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", confere: (b) => comeca(b, ZIP) },
  odt: { mime: "application/vnd.oasis.opendocument.text", confere: (b) => comeca(b, ZIP) },
  ods: { mime: "application/vnd.oasis.opendocument.spreadsheet", confere: (b) => comeca(b, ZIP) },
  odp: { mime: "application/vnd.oasis.opendocument.presentation", confere: (b) => comeca(b, ZIP) },
  zip: { mime: "application/zip", confere: (b) => comeca(b, ZIP) },
  doc: { mime: "application/msword", confere: (b) => comeca(b, OLE) },
  xls: { mime: "application/vnd.ms-excel", confere: (b) => comeca(b, OLE) },
  ppt: { mime: "application/vnd.ms-powerpoint", confere: (b) => comeca(b, OLE) },
  mp3: { mime: "audio/mpeg", confere: mp3 },
  txt: { mime: "text/plain", confere: texto },
  csv: { mime: "text/csv", confere: texto },
};
export const EXTENSOES_ARQUIVO = Object.keys(TIPOS);

/** "desconhecido" = extensão fora da lista; "nao-confere" = bytes não são do tipo da extensão. */
export function tipoDoArquivo(nome: string, b: Uint8Array): { mime: string } | "desconhecido" | "nao-confere" {
  const ext = nome.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] ?? "";
  const t = TIPOS[ext];
  if (!t) return "desconhecido";
  return t.confere(b) ? { mime: t.mime } : "nao-confere";
}

/** Cabeçalho de download: nome em ASCII (o resto vira ".") e o nome inteiro codificado para quem entende UTF-8. */
export const disposicao = (nome: string) =>
  `attachment; filename="${(nome || "arquivo").replace(/[^\x20-\x7e]|["\\]/g, ".")}"; filename*=UTF-8''${encodeURIComponent(nome || "arquivo")}`;
