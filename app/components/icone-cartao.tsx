/** Ícone de cartão escolhido pelo assunto do título (traço simples, cor herdada). Decorativo: aria-hidden. */
import { Icone, type Rede } from "./redes";
const MARCAS: [RegExp, Rede][] = [[/lattes/i, "lattes"], [/linkedin/i, "linkedin"], [/instagram/i, "instagram"], [/orcid/i, "orcid"]];
const ICONES: [RegExp, string][] = [
  [/\blobo\b/i, "M4 4l4 5h8l4-5v9a8 8 0 0 1-16 0zM9.5 13h.01M14.5 13h.01M10.5 17l1.5 1 1.5-1"],
  [/siracusa|arquimedes|matem[aá]tic/i, "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 3l7.8 13.5H4.2z"],
  [/\bgreg[oa]s?\b|\bgreco\b/i, "M3 21h18M5 18h14M6 18V8M10 18V8M14 18V8M18 18V8M4 8h16L12 3z"],
  [/intelig[eê]ncia artificial|\bia\b|machine|modelos? de linguagem/i, "M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 10h4v4h-4z"],
  [/filosofia da ci[eê]ncia|ci[eê]ncia|epistemolog/i, "M12 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 3c4.5 0 8 4 8 9s-3.5 9-8 9-8-4-8-9 3.5-9 8-9zM4.5 7.5c3.5-2 11.5 4 15 9M19.5 7.5c-3.5-2-11.5 4-15 9"],
  [/educa[çc][aã]o|ensino|aprendiz/i, "M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v6"],
  [/engenharia de software|software|programa|c[oó]digo/i, "M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"],
  [/filosofia da tecnologia|tecnologia/i, "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"],
  [/dados|pesquisa|an[aá]lise|indicador/i, "M4 20V10M10 20V4M16 20v-7M22 20H2"],
  [/publica|artigo|livro/i, "M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM4 17a2 2 0 0 1 2-2h12M8 7h6"],
  [/orcid|lattes|curr[ií]culo/i, "M4 5h16v14H4zM8 10a2 2 0 1 0 0.01 0M6 16c.5-1.5 1.5-2 2-2s1.5.5 2 2M13 10h4M13 13h4"],
  [/popper|bunge|kant|merquior|turing|moran|pensador|autor/i, "M7 7h4v6H5v-2a4 4 0 0 1 2-4zM15 7h4v6h-6v-2a4 4 0 0 1 2-4zM6 13c0 2-1 4-2 5M14 13c0 2-1 4-2 5"],
  [/projeto|eureka|framework/i, "M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"],
];
const PADRAO = "M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z";

export function IconeCartao({ titulo }: { titulo: string }) {
  const marca = MARCAS.find(([re]) => re.test(titulo))?.[1];
  if (marca)
    return (
      <span aria-hidden className="icone-cartao">
        <Icone tipo={marca} className="size-[22px]" />
      </span>
    );
  const d = ICONES.find(([re]) => re.test(titulo))?.[1] ?? PADRAO;
  return (
    <span aria-hidden className="icone-cartao">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    </span>
  );
}
