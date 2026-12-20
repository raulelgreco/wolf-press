/**
 * Tema de blocos do WordPress → tema do Wolf Press: só cores, fontes e imagens (prévia e fundo).
 * Modelos, partes, padrões e PHP não são convertidos (fase C4) e vão para o relatório.
 */
import { CONFIG_PADRAO } from "../app/config-padrao";
import type { ItemCatalogo } from "./fontes";
import { detectImage, MAX_IMAGE_BYTES } from "./image";
import { ErroTema, validarTema, type TemaJson } from "./temas";

type Cor = keyof TemaJson["cores"];
export type Relatorio = { cores: { slug: string; para: Cor }[]; fontes: { familia: string; para: string }[]; fora: string[] };

// Nomes comuns de paleta no WordPress → cor do Wolf Press (o primeiro que existir).
const PAPEIS: [Cor, string[]][] = [
  ["papel", ["base", "background", "white"]],
  ["terraEscura", ["contrast", "foreground", "black"]],
  ["terra", ["contrast-2", "secondary-text", "text"]],
  ["creme", ["base-2", "tertiary", "subtle-background", "light"]],
  ["mar", ["primary", "accent", "accent-1"]],
  ["marEscuro", ["primary-dark", "accent-dark"]],
  ["lima", ["secondary", "accent-2"]],
  ["limaClara", ["secondary-light", "accent-2-light"]],
];
const PASTAS_FORA = ["templates", "parts", "patterns", "styles", "inc", "functions.php"];

const hex = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${[...s.slice(1)].map((c) => c + c).join("")}`;
  return null;
};
const misturar = (a: string, b: string, p: number) => {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(n(a, i) * (1 - p) + n(b, i) * p).toString(16).padStart(2, "0")).join("")}`;
};

const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const caminho = (o: unknown, ...p: string[]) => p.reduce<unknown>((x, k) => obj(x)[k], o);

/** "var(--wp--preset--font-family--x)" ou "var:preset|font-family|x" → slug x. */
const slugDaFonte = (v: unknown) => (typeof v === "string" ? (/font-family(?:--|\|)([a-z0-9-]+)/.exec(v)?.[1] ?? null) : null);
const primeiroNome = (pilha: string) => pilha.split(",")[0]!.trim().replace(/^["']|["']$/g, "");

export function temaDoWordPress(
  arquivos: Record<string, Uint8Array>,
  nomes: string[],
  cat: readonly ItemCatalogo[],
): { tema: TemaJson; previa?: Uint8Array; fundoArquivo?: string; relatorio: Relatorio } {
  const tj = Object.keys(arquivos).find((n) => /^(?:[^/]+\/)?theme\.json$/.test(n));
  if (!tj) throw new ErroTema("Não achei o theme.json do tema do WordPress");
  const pasta = tj.slice(0, -"theme.json".length);
  let dado: unknown;
  try {
    dado = JSON.parse(new TextDecoder().decode(arquivos[tj]));
  } catch {
    throw new ErroTema("O theme.json não é um JSON válido");
  }
  const relatorio: Relatorio = { cores: [], fontes: [], fora: [] };

  // Cores
  const paleta = caminho(dado, "settings", "color", "palette");
  const porSlug = new Map<string, string>();
  for (const p of Array.isArray(paleta) ? paleta : []) {
    const slug = String(obj(p).slug ?? obj(p).name ?? "");
    const c = hex(obj(p).color);
    if (!slug) continue;
    if (c) porSlug.set(slug, c);
    else relatorio.fora.push(slug);
  }
  const cores = { ...CONFIG_PADRAO.aparencia.cores };
  const achadas = new Set<Cor>();
  const usados = new Set<string>();
  for (const [cor, slugs] of PAPEIS) {
    const s = slugs.find((x) => porSlug.has(x) && !usados.has(x));
    if (!s) continue;
    cores[cor] = porSlug.get(s)!;
    achadas.add(cor);
    usados.add(s);
    relatorio.cores.push({ slug: s, para: cor });
  }
  for (const s of porSlug.keys()) if (!usados.has(s)) relatorio.fora.push(s);
  // Completa as que faltaram a partir das achadas (sem nenhuma achada, fica a paleta neutra do Wolf Press).
  if (!achadas.has("creme") && (achadas.has("papel") || achadas.has("terraEscura"))) cores.creme = misturar(cores.papel, cores.terraEscura, 0.07);
  if (!achadas.has("terra") && achadas.has("terraEscura")) cores.terra = misturar(cores.terraEscura, cores.papel, 0.25);
  if (!achadas.has("marEscuro") && achadas.has("mar")) cores.marEscuro = misturar(cores.mar, "#000000", 0.25);
  if (!achadas.has("limaClara") && achadas.has("lima")) cores.limaClara = misturar(cores.lima, cores.papel, 0.5);

  // Fontes: a dos títulos e a do texto, pelo slug usado nos estilos; sem estilo, a primeira da lista.
  const familias = caminho(dado, "settings", "typography", "fontFamilies");
  const lista = (Array.isArray(familias) ? familias : []).map((f) => ({ slug: String(obj(f).slug ?? ""), pilha: String(obj(f).fontFamily ?? "") })).filter((f) => f.pilha);
  const daPilha = (slug: string | null) => (slug ? lista.find((f) => f.slug === slug) : undefined) ?? lista[0];
  const titulo = daPilha(slugDaFonte(caminho(dado, "styles", "elements", "heading", "typography", "fontFamily")) ?? slugDaFonte(caminho(dado, "styles", "elements", "h1", "typography", "fontFamily")));
  const texto = daPilha(slugDaFonte(caminho(dado, "styles", "typography", "fontFamily")));
  const doCatalogo = (f: { pilha: string } | undefined) => {
    if (!f) return "sistema";
    const nome = primeiroNome(f.pilha);
    const item = cat.find((x) => x.familia.toLowerCase() === nome.toLowerCase());
    if (!item) {
      if (!relatorio.fora.includes(nome)) relatorio.fora.push(nome);
      return "sistema";
    }
    if (!relatorio.fontes.some((x) => x.familia === item.familia)) relatorio.fontes.push({ familia: item.familia, para: item.familia });
    return item.familia;
  };
  const ft = doCatalogo(titulo);
  const fx = doCatalogo(texto);
  const fontes = { titulos: ft, texto: fx, marca: ft === "sistema" ? "bricolage" : ft };

  // Nome, autor e versão do style.css
  const css = arquivos[`${pasta}style.css`] ? new TextDecoder().decode(arquivos[`${pasta}style.css`]) : "";
  const campo = (k: string) => new RegExp(`^\\s*\\*?\\s*${k}:\\s*(.+)$`, "mi").exec(css)?.[1]?.trim().slice(0, 80) ?? "";

  // Imagens: screenshot como prévia; fundo só se apontar para um arquivo de dentro do tema.
  const shot = Object.entries(arquivos).find(([n]) => new RegExp(`^${pasta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}screenshot\\.(png|jpe?g|webp)$`).test(n))?.[1];
  const previa = shot && shot.length <= MAX_IMAGE_BYTES && detectImage(shot) ? shot : undefined;
  const url = caminho(dado, "styles", "background", "backgroundImage", "url");
  let fundoArquivo: string | undefined;
  if (typeof url === "string" && url.startsWith("file:./")) {
    const rel = url.slice("file:./".length);
    if (/^[A-Za-z0-9._/-]+\.(png|jpe?g|webp|avif)$/.test(rel) && !rel.split("/").includes("..")) fundoArquivo = pasta + rel;
  }
  const modo = caminho(dado, "styles", "background", "backgroundSize") === "cover" ? "cobrir" : "repetir";

  for (const n of nomes) {
    const topo = n.slice(pasta.length).split("/")[0]!;
    if (n.startsWith(pasta) && PASTAS_FORA.includes(topo) && !relatorio.fora.includes(topo)) relatorio.fora.push(topo);
  }

  const tema = validarTema({
    formato: 1,
    nome: campo("Theme Name") || "Tema do WordPress",
    autor: campo("Author"),
    versao: campo("Version").slice(0, 20),
    descricao: "",
    cores,
    fontes,
    ...(fundoArquivo ? { fundo: { modo } } : {}),
  });
  return { tema, previa, fundoArquivo, relatorio };
}
