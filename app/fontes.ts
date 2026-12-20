/**
 * Fontes do site: as já empacotadas em app.css, as do sistema e as do Google instaladas pelo painel
 * (valor "g:<id>", arquivos copiados para o próprio site; nada carrega do Google na visita).
 */
export const FONTES = {
  titulos: { bricolage: '"Bricolage Grotesque Variable", system-ui, sans-serif', sistema: "system-ui, sans-serif" },
  texto: { literata: '"Literata Variable", Georgia, serif', georgia: "Georgia, serif", sistema: "system-ui, sans-serif" },
  marca: { rajdhani: '"Rajdhani", system-ui, sans-serif', bricolage: '"Bricolage Grotesque Variable", system-ui, sans-serif' },
} as const;

const EMBUTIDAS: Record<string, string> = { ...FONTES.titulos, ...FONTES.texto, ...FONTES.marca };
export const ehEmbutida = (chave: string) => Object.hasOwn(EMBUTIDAS, chave);
export const RE_GOOGLE = /^g:[a-z0-9-]{1,80}$/;

export type ArquivoFonte = { arquivo: string; subset: string; peso: number; estilo: string };
export type FonteInstalada = { id: string; familia: string; categoria: string; arquivos: ArquivoFonte[] };

const RESERVA: Record<string, string> = { serif: "Georgia, serif", monospace: "ui-monospace, monospace" };
const reserva = (categoria: string) => RESERVA[categoria] ?? "system-ui, sans-serif";

/** Valor CSS de font-family para uma chave da aparência. Fonte do Google que sumiu cai na do sistema. */
export function familiaCss(chave: string, instaladas: readonly FonteInstalada[]): string {
  if (ehEmbutida(chave)) return EMBUTIDAS[chave]!;
  const f = chave.startsWith("g:") ? instaladas.find((x) => x.id === chave.slice(2)) : undefined;
  return f ? `"${f.familia}", ${reserva(f.categoria)}` : "system-ui, sans-serif";
}

const FAIXAS: Record<string, string> = {
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext":
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
};

/** @font-face das fontes instaladas, servidas pelo próprio site. Família e nomes já foram conferidos na instalação. */
export function fontFaces(lista: readonly FonteInstalada[]): string {
  return lista
    .flatMap((f) =>
      f.arquivos.map(
        (a) =>
          `@font-face{font-family:"${f.familia}";font-style:${a.estilo};font-weight:${a.peso};font-display:swap;` +
          `src:url(/api/fontes/${f.id}/${a.arquivo}) format("woff2");unicode-range:${FAIXAS[a.subset] ?? FAIXAS.latin}}`,
      ),
    )
    .join("");
}
