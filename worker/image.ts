/**
 * Tipo real da imagem pelos primeiros bytes (assinatura). Nome e Content-Type do envio são ignorados.
 * Só formatos raster sem script: JPEG, PNG, WebP, AVIF. SVG, GIF, HTML e o resto → null.
 */
export type ImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/avif";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const EXT: Record<ImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

export function detectImage(b: Uint8Array): ImageMime | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (ascii(b, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(b, 8, 12))) return "image/avif";
  return null;
}
