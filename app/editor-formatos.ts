/** Barra de formatação do editor do painel (sem React, para poder testar). */
// Botões da barra de formatação: o que entra antes e depois do texto selecionado (ou no começo da linha).
export type Fmt = { rotulo: string; titulo: string; antes: string; depois?: string; linha?: boolean; exemplo: string; atalho?: string };
export const FORMATOS: Fmt[] = [
  { rotulo: "N", titulo: "Negrito", antes: "**", depois: "**", exemplo: "texto em negrito", atalho: "b" },
  { rotulo: "I", titulo: "Itálico", antes: "*", depois: "*", exemplo: "texto em itálico", atalho: "i" },
  { rotulo: "T", titulo: "Título de seção", antes: "## ", linha: true, exemplo: "Título" },
  { rotulo: "t", titulo: "Subtítulo", antes: "### ", linha: true, exemplo: "Subtítulo" },
  { rotulo: "•", titulo: "Lista", antes: "- ", linha: true, exemplo: "item" },
  { rotulo: "1.", titulo: "Lista numerada", antes: "1. ", linha: true, exemplo: "item" },
  { rotulo: "❝", titulo: "Citação", antes: "> ", linha: true, exemplo: "citação" },
  { rotulo: "</>", titulo: "Código", antes: "`", depois: "`", exemplo: "código" },
  { rotulo: "Link", titulo: "Link", antes: "[", depois: "](https://)", exemplo: "texto do link", atalho: "k" },
  { rotulo: "—", titulo: "Linha separadora", antes: "\n\n---\n\n", exemplo: "" },
];

/** Aplica um formato na seleção e devolve o novo texto e onde fica a seleção. */
export function formatar(valor: string, ini: number, fim: number, f: Fmt) {
  const sel = valor.slice(ini, fim) || f.exemplo;
  if (f.linha) {
    const comeco = valor.lastIndexOf("\n", ini - 1) + 1;
    const linhas = (valor.slice(comeco, fim) || f.exemplo).split("\n");
    const feito = linhas.map((l, i) => (f.antes === "1. " ? `${i + 1}. ` : f.antes) + l.replace(/^(#{1,6} |- |\d+\. |> )/, "")).join("\n");
    return { texto: valor.slice(0, comeco) + feito + valor.slice(Math.max(fim, comeco)), ini: comeco, fim: comeco + feito.length };
  }
  const depois = f.depois ?? "";
  const texto = valor.slice(0, ini) + f.antes + sel + depois + valor.slice(fim);
  return { texto, ini: ini + f.antes.length, fim: ini + f.antes.length + sel.length };
}

