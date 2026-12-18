/** Contraste de cores pela fórmula da WCAG 2 (texto normal precisa de 4,5 : 1). */
const canal = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luz = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
};
export function contraste(a: string, b: string): number {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

type Cores = Record<"papel" | "creme" | "terra" | "terraEscura" | "mar" | "marEscuro" | "lima" | "limaClara", string>;
/** Pares texto/fundo que o site usa de verdade: texto, cartões, botões, etiquetas e rodapé. */
const PARES: [keyof Cores, keyof Cores][] = [
  ["terra", "papel"],
  ["terraEscura", "creme"],
  ["papel", "marEscuro"],
  ["terraEscura", "lima"],
  ["creme", "terra"],
];
export function paresFracos(cores: Cores): { par: [keyof Cores, keyof Cores]; razao: number }[] {
  return PARES.map((par) => ({ par, razao: contraste(cores[par[0]], cores[par[1]]) })).filter((p) => p.razao < 4.5);
}
