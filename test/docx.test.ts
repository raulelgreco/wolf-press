import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { docxParaHtml, ehDocx } from "../worker/docx";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (conteudo: string, props = "") => `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${conteudo}</w:p>`;
const r = (t: string, props = "") => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${t}</w:t></w:r>`;
export const montarDocx = (corpo: string, notas = "") =>
  zipSync({
    "[Content_Types].xml": strToU8("<Types/>"),
    "word/document.xml": strToU8(`<?xml version="1.0"?><w:document ${W}><w:body>${corpo}<w:sectPr/></w:body></w:document>`),
    ...(notas ? { "word/footnotes.xml": strToU8(`<w:footnotes ${W}>${notas}</w:footnotes>`) } : {}),
  });

describe("Word para leitura", () => {
  it("parágrafos, títulos, negrito, itálico e texto escapado, cada parágrafo numerado", () => {
    const html = docxParaHtml(
      montarDocx(
        p(r("Introdução"), '<w:pStyle w:val="Heading1"/>') +
          p(r("Texto ") + r("forte", "<w:b/>") + r(" e ") + r("inclinado", "<w:i/>") + r(" com <tag> & aspas")) +
          p("") +
          p(r("Seção"), '<w:pStyle w:val="Ttulo2"/>'),
      ),
    );
    expect(html).toBe(
      '<h2 data-p="0">Introdução</h2>' +
        '<p data-p="1">Texto <strong>forte</strong> e <em>inclinado</em> com &lt;tag&gt; &amp; aspas</p>' +
        '<h3 data-p="2">Seção</h3>',
    );
  });

  it("listas, tabelas e notas de rodapé", () => {
    const lista = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>';
    const html = docxParaHtml(
      montarDocx(
        p(r("um"), lista) +
          p(r("dois"), lista) +
          p(r("Frase") + '<w:r><w:footnoteReference w:id="2"/></w:r>') +
          `<w:tbl><w:tr><w:tc>${p(r("A"))}</w:tc><w:tc>${p(r("B"))}</w:tc></w:tr></w:tbl>`,
        `<w:footnote w:id="0"><w:p/></w:footnote><w:footnote w:id="2">${p(r("Fonte da nota."))}</w:footnote>`,
      ),
    );
    expect(html).toBe(
      '<ul><li data-p="0">um</li><li data-p="1">dois</li></ul>' +
        '<p data-p="2">Frase<sup>[1]</sup></p>' +
        '<table><tr><td><p data-p="3">A</p></td><td><p data-p="4">B</p></td></tr></table>' +
        '<ol class="notas"><li data-p="5">Fonte da nota.</li></ol>',
    );
  });

  it("só aceita Word de verdade (.docx)", () => {
    expect(ehDocx(montarDocx(p(r("x"))))).toBe(true);
    expect(ehDocx(strToU8("%PDF-1.4 ..."))).toBe(false);
    expect(ehDocx(zipSync({ "a.txt": strToU8("oi") }))).toBe(false);
  });
});
