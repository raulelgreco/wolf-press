import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { comentarDocx, docxParaHtml, ehDocx, textoDoBloco } from "../worker/docx";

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

  it("recusa Word forjado: entrada sem compressão que declara tamanho menor que o real", () => {
    const z = zipSync({ "word/document.xml": strToU8(`<w:document ${W}><w:body>${p(r("x".repeat(4096)))}</w:body></w:document>`) }, { level: 0 }) as Uint8Array<ArrayBuffer>;
    expect(ehDocx(z)).toBe(true);
    const dv = new DataView(z.buffer);
    let i = z.length - 22;
    while (dv.getUint32(i, true) !== 0x02014b50) i--;
    dv.setUint32(i + 24, 1, true); // índice do zip passa a dizer "1 byte"
    expect(ehDocx(z)).toBe(false);
    expect(() => comentarDocx(z, [], "2026-01-01")).toThrow();
  });
});

describe("Word devolvido com grifos e comentários", () => {
  const ler = (z: Uint8Array, nome: string) => new TextDecoder().decode(unzipSync(z)[nome]);
  const base = () =>
    zipSync({
      "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'),
      "word/_rels/document.xml.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'),
      "word/document.xml": strToU8(
        `<w:document ${W}><w:body>` +
          p(r("Título"), '<w:pStyle w:val="Heading1"/>') +
          p(r("Texto ") + r("forte &amp; claro", '<w:b/><w:u w:val="single"/>') + r(" fim.")) +
          "<w:sectPr/></w:body></w:document>",
      ),
    });

  it("o texto do bloco (sem as notas de rodapé) é o que o navegador seleciona", () => {
    const html = '<p data-p="0">A<sup>[1]</sup> &amp; <strong>B</strong><br>C</p><p data-p="1">x</p>';
    expect(textoDoBloco(html, 0)).toBe("A & BC");
    expect(textoDoBloco(html, 1)).toBe("x");
    expect(textoDoBloco(html, 9)).toBeNull();
  });

  it("marca o trecho em amarelo, liga o comentário ao trecho e o texto continua o mesmo", () => {
    // "Texto forte & claro fim." → "forte & cl" = 6..16
    const z = comentarDocx(base(), [{ p: 1, inicio: 6, fim: 16, comentario: "Explique melhor", autor: "Org Teste" }], "2026-12-21T10:00:00Z");
    const doc = ler(z, "word/document.xml");
    expect(doc).toContain('<w:commentRangeStart w:id="0"/>');
    expect(doc).toContain('<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>');
    // trecho grifado: amarelo antes do sublinhado (ordem que o Word exige)
    expect(doc).toContain('<w:rPr><w:b/><w:highlight w:val="yellow"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">forte &amp; cl</w:t>');
    expect(doc).toContain('<w:t xml:space="preserve">aro</w:t>');
    expect(doc.indexOf("commentRangeStart")).toBeLessThan(doc.indexOf(">forte"));
    expect(doc.indexOf("commentRangeEnd")).toBeGreaterThan(doc.indexOf(">forte"));
    const com = ler(z, "word/comments.xml");
    expect(com).toContain('<w:comment w:id="0" w:author="Org Teste" w:date="2026-12-21T10:00:00Z" w:initials="OT">');
    expect(com).toContain("Explique melhor");
    expect(ler(z, "word/_rels/document.xml.rels")).toContain('Target="comments.xml"');
    expect(ler(z, "[Content_Types].xml")).toContain('PartName="/word/comments.xml"');
    expect(docxParaHtml(z)).toBe(docxParaHtml(base()));
  });

  it("comentário já existente no Word do autor é mantido; os novos vêm depois", () => {
    const um = comentarDocx(base(), [{ p: 0, inicio: 0, fim: 6, comentario: "Primeiro", autor: "A" }], "2026-12-21T10:00:00Z");
    const dois = comentarDocx(um, [{ p: 1, inicio: 0, fim: 5, comentario: "Segundo", autor: "B" }], "2026-12-21T11:00:00Z");
    const com = ler(dois, "word/comments.xml");
    expect(com).toContain('w:id="0"');
    expect(com).toContain('<w:comment w:id="1"');
    expect(ler(dois, "word/_rels/document.xml.rels").match(/comments\.xml/g)).toHaveLength(1);
    expect(ler(dois, "[Content_Types].xml").match(/comments\.xml/g)).toHaveLength(1);
  });
});
