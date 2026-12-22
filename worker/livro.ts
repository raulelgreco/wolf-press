/**
 * Livro final de uma chamada em Word: folha de rosto, sumário (atualiza ao abrir), nota dos organizadores, prefácio
 * e os capítulos na ordem escolhida, com notas de rodapé renumeradas no livro todo.
 * Os capítulos vêm do HTML de leitura (docxParaHtml): o mesmo formato que o leitor entende.
 * Limite conhecido: imagens dos textos originais não entram (o leitor também não as lê); trocar se os textos reais tiverem figuras.
 */
import { zipSync } from "fflate";

export type Capitulo = { titulo: string; autores: string; html: string };
export type DadosLivro = { titulo: string; subtitulo: string; organizadores: string; nota: string; prefacio: string; capitulos: Capitulo[] };

const ENT: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const dec = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENT[e] ?? m)));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const run = (t: string, rPr = "") => `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const par = (runs: string, estilo = "", extra = "") => `<w:p>${estilo || extra ? `<w:pPr>${estilo ? `<w:pStyle w:val="${estilo}"/>` : ""}${extra}</w:pPr>` : ""}${runs}</w:p>`;
const quebra = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
const linhas = (texto: string, estilo = "") => texto.split("\n").map((l) => par(l.trim() ? run(l) : "", estilo)).join("");

/** Trecho do HTML de leitura em runs do Word; <sup>[k]</sup> vira chamada da nota (numero(k)). */
function runs(html: string, nota: (k: number) => number) {
  let b = false;
  let i = false;
  let out = "";
  for (const [tok] of html.matchAll(/<sup>\[\d+\]<\/sup>|<[^>]+>|[^<]+/g)) {
    if (tok.startsWith("<sup>")) out += `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${nota(Number(tok.match(/\d+/)![0]))}"/></w:r>`;
    else if (/^<strong/.test(tok)) b = true;
    else if (tok === "</strong>") b = false;
    else if (/^<em/.test(tok)) i = true;
    else if (tok === "</em>") i = false;
    else if (/^<br/.test(tok)) out += "<w:r><w:br/></w:r>";
    else if (!tok.startsWith("<")) out += run(dec(tok), (b ? "<w:b/>" : "") + (i ? "<w:i/>" : ""));
  }
  return out;
}

export function montarLivro(d: DadosLivro): Uint8Array {
  const notas: string[] = []; // conteúdo (runs) de cada nota, na ordem do livro; id no Word = posição + 1
  const corpo: string[] = [];
  // Folha de rosto
  corpo.push(par(run(d.titulo), "Title"));
  if (d.subtitulo) corpo.push(par(run(d.subtitulo), "Subtitle"));
  if (d.organizadores) corpo.push(par(run(`Organização: ${d.organizadores}`), "", '<w:jc w:val="center"/>'));
  corpo.push(quebra);
  // Sumário: campo do Word, preenchido ao abrir (settings updateFields)
  corpo.push(par(run("Sumário"), "TOCHeading"));
  corpo.push(
    par(
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
        run("Atualize o sumário: clique com o botão direito aqui e escolha “Atualizar campo”.") +
        '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
    ),
  );
  corpo.push(quebra);
  for (const [titulo, texto, falta] of [
    ["Nota dos organizadores", d.nota, "[Escreva aqui a nota dos organizadores]"],
    ["Prefácio", d.prefacio, "[Escreva aqui o prefácio]"],
  ] as const) {
    corpo.push(par(run(titulo), "Heading1"), linhas(texto.trim() || falta), quebra);
  }
  d.capitulos.forEach((c, ci) => {
    if (ci) corpo.push(quebra);
    corpo.push(par(run(c.titulo), "Heading1"));
    if (c.autores) corpo.push(par(run(c.autores, "<w:i/>"), "Autores"));
    const base = notas.length;
    const nota = (k: number) => base + k;
    const blocos = c.html.match(/<table>[\s\S]*?<\/table>|<ol class="notas">[\s\S]*?<\/ol>|<(h[2-4]|p|li) data-p="\d+">[\s\S]*?<\/\1>/g) ?? [];
    for (const bl of blocos) {
      if (bl.startsWith("<table>")) {
        const trs = [...bl.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(
          ([, tr]) =>
            "<w:tr>" +
            [...tr!.matchAll(/<td>([\s\S]*?)<\/td>/g)]
              .map(([, td]) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${[...td!.matchAll(/<p data-p="\d+">([\s\S]*?)<\/p>/g)].map(([, p]) => par(runs(p!, nota))).join("") || "<w:p/>"}</w:tc>`)
              .join("") +
            "</w:tr>",
        );
        corpo.push(`<w:tbl><w:tblPr><w:tblStyle w:val="Tabela"/><w:tblW w:w="5000" w:type="pct"/></w:tblPr>${trs.join("")}</w:tbl>`);
      } else if (bl.startsWith('<ol class="notas">')) {
        for (const [, li] of bl.matchAll(/<li data-p="\d+">([\s\S]*?)<\/li>/g)) notas.push(runs(li!, nota));
      } else {
        const [, tag, conteudo] = bl.match(/^<(h[2-4]|p|li) data-p="\d+">([\s\S]*)<\/\1>$/)!;
        const r = runs(conteudo!, nota);
        if (tag === "li") corpo.push(par(r, "", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'));
        else if (tag === "p") corpo.push(par(r));
        else corpo.push(par(r, `Heading${Number(tag![1])}`)); // h2 do capítulo vira Título 2: abaixo do título do capítulo
      }
    }
  });

  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const xml = (s: string) => new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`);
  const documento = `<w:document ${NS}><w:body>${corpo.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1134" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const rodape =
    `<w:footnotes ${NS}>` +
    '<w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>' +
    '<w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>' +
    notas.map((n, i) => `<w:footnote w:id="${i + 1}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:tab/></w:r>${n}</w:p></w:footnote>`).join("") +
    "</w:footnotes>";
  const titulo = (id: string, nome: string, nivel: number, tam: number) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="160"/><w:outlineLvl w:val="${nivel}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${tam}"/></w:rPr></w:style>`;
  const estilos =
    `<w:styles ${NS}>` +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="2400" w:after="240"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:sz w:val="32"/></w:rPr></w:style>' +
    titulo("Heading1", "heading 1", 0, 32) +
    titulo("Heading2", "heading 2", 1, 28) +
    titulo("Heading3", "heading 3", 2, 26) +
    titulo("Heading4", "heading 4", 3, 24) +
    '<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Autores"><w:name w:val="Autores"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="360"/><w:jc w:val="right"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="FootnoteText"><w:name w:val="footnote text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:left="284" w:hanging="284"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>' +
    '<w:style w:type="table" w:styleId="Tabela"><w:name w:val="Tabela"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr></w:style>' +
    "</w:styles>";
  const numeracao = `<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const config = `<w:settings ${NS}><w:updateFields w:val="true"/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr></w:settings>`;
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  return zipSync({
    "[Content_Types].xml": xml(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
        '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>' +
        '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>',
    ),
    "_rels/.rels": xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/_rels/document.xml.rels": xml(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/numbering" Target="numbering.xml"/>` +
        `<Relationship Id="rId3" Type="${R}/footnotes" Target="footnotes.xml"/><Relationship Id="rId4" Type="${R}/settings" Target="settings.xml"/></Relationships>`,
    ),
    "word/document.xml": xml(documento),
    "word/styles.xml": xml(estilos),
    "word/numbering.xml": xml(numeracao),
    "word/footnotes.xml": xml(rodape),
    "word/settings.xml": xml(config),
  });
}
