/**
 * Word (.docx) para HTML de leitura (chamadas para publicação). Cobre parágrafos, títulos, negrito, itálico, listas,
 * tabelas e notas de rodapé; cada bloco leva data-p (número) para os grifos do organizador acharem o lugar.
 * shortcut: lê o XML com expressões regulares (sem tabela dentro de tabela nem imagens); trocar por um leitor de XML se os textos reais pedirem.
 */
import { unzipSync } from "fflate";

const MAX_XML = 20_000_000; // proteção contra arquivo compactado que "explode" ao abrir

function abrir(bytes: Uint8Array): Record<string, Uint8Array> | null {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null;
  try {
    const arq = unzipSync(bytes, { filter: (f) => (f.name === "word/document.xml" || f.name === "word/footnotes.xml") && f.originalSize <= MAX_XML });
    return arq["word/document.xml"] ? arq : null;
  } catch {
    return null;
  }
}

export const ehDocx = (bytes: Uint8Array) => abrir(bytes) !== null;

const ENT: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const decodificar = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENT[e] ?? m)));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ligado = (rPr: string, tag: "b" | "i") => new RegExp(`<w:${tag}(?: w:val="(?:true|1|on)")?\\s*/>`).test(rPr);

export function docxParaHtml(bytes: Uint8Array): string {
  const arq = abrir(bytes);
  if (!arq) throw new Error("não é um arquivo Word (.docx)");
  const td = new TextDecoder();
  const doc = td.decode(arq["word/document.xml"]);
  const corpo = doc.slice(doc.indexOf("<w:body"), doc.lastIndexOf("</w:body>"));
  let n = 0;
  const notasOrdem: string[] = []; // ids das notas na ordem em que aparecem no texto

  /** Conteúdo de um parágrafo: trechos com o mesmo formato juntos. */
  const conteudo = (px: string) => {
    const trechos: { f: string; t: string }[] = [];
    for (const [run] of px.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
      const rPr = run.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
      const f = (ligado(rPr, "b") ? "b" : "") + (ligado(rPr, "i") ? "i" : "");
      let t = "";
      for (const [m, txt] of run.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:footnoteReference [^>]*w:id="(\d+)"[^>]*\/>/g)) {
        if (m.startsWith("<w:tab")) t += " ";
        else if (m.startsWith("<w:br")) t += "\n";
        else if (m.startsWith("<w:footnoteReference")) {
          const id = m.match(/w:id="(\d+)"/)![1]!;
          notasOrdem.push(id);
          trechos.push({ f: "nota", t: String(notasOrdem.length) });
          continue;
        } else t += decodificar(txt ?? "");
      }
      if (!t) continue;
      const ult = trechos.at(-1);
      if (ult && ult.f === f) ult.t += t;
      else trechos.push({ f, t });
    }
    return trechos
      .map(({ f, t }) => {
        if (f === "nota") return `<sup>[${t}]</sup>`;
        let h = esc(t).replace(/\n/g, "<br>");
        if (f.includes("i")) h = `<em>${h}</em>`;
        if (f.includes("b")) h = `<strong>${h}</strong>`;
        return h;
      })
      .join("");
  };

  const paragrafo = (px: string, emTabela = false) => {
    const html = conteudo(px);
    if (!html.replace(/<[^>]+>/g, "").trim()) return { tipo: "vazio" as const, html: "" };
    const estilo = px.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "";
    const nivel = estilo.match(/(?:heading|t[ií]?tulo)\s*(\d)/i)?.[1];
    if (nivel && !emTabela) {
      const h = Math.min(Number(nivel) + 1, 4);
      return { tipo: "bloco" as const, html: `<h${h} data-p="${n++}">${html}</h${h}>` };
    }
    if (!emTabela && /<w:numPr>/.test(px)) return { tipo: "item" as const, html: `<li data-p="${n++}">${html}</li>` };
    return { tipo: "bloco" as const, html: `<p data-p="${n++}">${html}</p>` };
  };

  const saida: string[] = [];
  let lista = false;
  for (const [bloco] of corpo.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g)) {
    let html: string;
    let tipo: "vazio" | "bloco" | "item";
    if (bloco.startsWith("<w:tbl")) {
      const linhas = [...bloco.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map(
        ([tr]) =>
          "<tr>" +
          [...tr.matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map(([tc]) => "<td>" + [...tc.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(([px]) => paragrafo(px, true).html).join("") + "</td>").join("") +
          "</tr>",
      );
      ({ tipo, html } = { tipo: "bloco", html: `<table>${linhas.join("")}</table>` });
    } else ({ tipo, html } = paragrafo(bloco));
    if (tipo === "vazio") continue;
    if (tipo === "item" && !lista) saida.push("<ul>");
    if (tipo !== "item" && lista) saida.push("</ul>");
    lista = tipo === "item";
    saida.push(html);
  }
  if (lista) saida.push("</ul>");

  if (notasOrdem.length && arq["word/footnotes.xml"]) {
    const xml = td.decode(arq["word/footnotes.xml"]);
    const notas = new Map([...xml.matchAll(/<w:footnote [^>]*w:id="(\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/g)].map(([, id, c]) => [id!, c!]));
    saida.push(
      '<ol class="notas">' +
        notasOrdem.map((id) => `<li data-p="${n++}">${[...(notas.get(id) ?? "").matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(([px]) => conteudo(px)).join(" ")}</li>`).join("") +
        "</ol>",
    );
  }
  return saida.join("");
}
