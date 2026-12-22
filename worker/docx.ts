/**
 * Word (.docx) para HTML de leitura (chamadas para publicação). Cobre parágrafos, títulos, negrito, itálico, listas,
 * tabelas e notas de rodapé; cada bloco leva data-p (número) para os grifos do organizador acharem o lugar.
 * Limite conhecido: lê o XML com expressões regulares (sem tabela dentro de tabela nem imagens); trocar por um leitor de XML se os textos reais pedirem.
 */
import { unzipSync, zipSync } from "fflate";

const MAX_XML = 20_000_000; // proteção contra arquivo compactado que "explode" ao abrir

/** Zip forjado: sem compressão, o tamanho declarado tem de bater com o real (senão a leitura estoura a memória). */
const entradaHonesta = (f: { compression: number; size: number; originalSize: number }) => {
  if (f.compression === 0 && f.size !== f.originalSize) throw new Error("arquivo Word inválido");
  return true;
};

function abrir(bytes: Uint8Array): Record<string, Uint8Array> | null {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null;
  try {
    const arq = unzipSync(bytes, { filter: (f) => entradaHonesta(f) && (f.name === "word/document.xml" || f.name === "word/footnotes.xml") && f.originalSize <= MAX_XML });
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

export const docxParaHtml = (bytes: Uint8Array) => ler(bytes).html;

/** Lê o Word: HTML de leitura, o XML do documento e onde fica cada bloco numerado (data-p) dentro dele. */
function ler(bytes: Uint8Array) {
  const arq = abrir(bytes);
  if (!arq) throw new Error("não é um arquivo Word (.docx)");
  const td = new TextDecoder();
  const doc = td.decode(arq["word/document.xml"]);
  const base = doc.indexOf("<w:body");
  const corpo = doc.slice(base, doc.lastIndexOf("</w:body>"));
  const posicoes = new Map<number, [number, number]>();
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

  const paragrafo = (px: string, emTabela: boolean, pos: number) => {
    const html = conteudo(px);
    if (!html.replace(/<[^>]+>/g, "").trim()) return { tipo: "vazio" as const, html: "" };
    posicoes.set(n, [pos, pos + px.length]);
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
  for (const { 0: bloco, index: ib } of corpo.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g)) {
    const pb = base + ib;
    let html: string;
    let tipo: "vazio" | "bloco" | "item";
    if (bloco.startsWith("<w:tbl")) {
      const linhas = [...bloco.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map(
        ({ 0: tr, index: ir }) =>
          "<tr>" +
          [...tr.matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)]
            .map(({ 0: tc, index: ic }) => "<td>" + [...tc.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(({ 0: px, index: ip }) => paragrafo(px, true, pb + ir + ic + ip).html).join("") + "</td>")
            .join("") +
          "</tr>",
      );
      ({ tipo, html } = { tipo: "bloco", html: `<table>${linhas.join("")}</table>` });
    } else ({ tipo, html } = paragrafo(bloco, false, pb));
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
  return { html: saida.join(""), doc, posicoes };
}

/** Texto de um bloco do HTML de leitura como o navegador seleciona: sem as chamadas de nota (<sup>) e sem marcas. */
export function textoDoBloco(html: string, p: number) {
  const m = html.match(new RegExp(`<(h[2-4]|p|li) data-p="${p}">([\\s\\S]*?)</\\1>`));
  return m ? decodificar(m[2]!.replace(/<sup>[\s\S]*?<\/sup>/g, "").replace(/<[^>]+>/g, "")) : null;
}

// ---------- Word devolvido ao autor com grifos amarelos e comentários de verdade ----------
export type NotaWord = { p: number; inicio: number; fim: number; comentario: string; autor: string; tipo?: string; sugestao?: string; estado?: string; respostas?: { autor: string; texto: string }[] };
type Marca = { id: number; inicio: number; fim: number; troca: boolean; sugestao: string; autor: string; ids: number[] };
const NS_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
// Ordem dos itens de formatação que o Word exige: o grifo vem antes destes.
const DEPOIS_DO_GRIFO = ["u", "effect", "bdr", "shd", "fitText", "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath", "rPrChange"];
const attr = (s: string) => esc(s).replace(/"/g, "&quot;");

function grifar(rPr: string) {
  const h = '<w:highlight w:val="yellow"/>';
  if (!rPr) return `<w:rPr>${h}</w:rPr>`;
  const r = rPr.replace(/<w:highlight [^>]*\/>/g, "");
  const m = r.match(new RegExp(`<w:(?:${DEPOIS_DO_GRIFO.join("|")})[ />]`));
  return m ? r.slice(0, m.index) + h + r.slice(m.index) : r.replace("</w:rPr>", `${h}</w:rPr>`);
}

/** Um parágrafo com os trechos comentados: corta os pedaços de texto nas posições, grifa e põe as marcas do comentário. */
function comentarParagrafo(px: string, notas: Marca[], data = "", aplicar = false) {
  let pos = 0;
  let rev = 900_000; // ids das alterações controladas (não podem repetir os dos comentários)
  const inseridas = new Set<number>();
  const comentadas = notas.filter((n) => n.ids.length);
  const trocas = notas.filter((n) => n.troca);
  const quem = (n: Marca) => `w:id="${rev++}" w:author="${attr(n.autor)}" w:date="${data}"`;
  const texto = (t: string) => `<w:t xml:space="preserve">${esc(t)}</w:t>`;
  // Inclusão sugerida que cai na posição b (depois do trecho excluído, se houver).
  const incluir = (b: number, rp: string, abre: string) =>
    trocas
      .filter((n) => n.fim === b && n.sugestao && !inseridas.has(n.id))
      .map((n) => (inseridas.add(n.id), aplicar ? `${abre}${rp}${texto(n.sugestao)}</w:r>` : `<w:ins ${quem(n)}>${abre}${rp}${texto(n.sugestao)}</w:r></w:ins>`))
      .join("");
  const abertas = new Set<number>();
  const fechadas = new Set<number>();
  const inicio = (a: number) =>
    comentadas
      .filter((n) => n.inicio === a && !abertas.has(n.id))
      .map((n) => (abertas.add(n.id), n.ids.map((i) => `<w:commentRangeStart w:id="${i}"/>`).join("")))
      .join("");
  const fim = (b: number) =>
    comentadas
      .filter((n) => n.fim === b && abertas.has(n.id) && !fechadas.has(n.id))
      .map((n) => (fechadas.add(n.id), n.ids.map((i) => `<w:commentRangeEnd w:id="${i}"/><w:r><w:commentReference w:id="${i}"/></w:r>`).join("")))
      .join("");
  const grifado = (a: number, b: number) => notas.some((n) => !n.troca && n.inicio <= a && b <= n.fim);
  const excluida = (a: number, b: number) => trocas.find((n) => n.inicio < n.fim && n.inicio <= a && b <= n.fim);
  let saida = px.replace(/<w:r[ >][\s\S]*?<\/w:r>/g, (run) => {
    const abre = run.match(/^<w:r(?:\s[^>]*)?>/)![0];
    const rPr = run.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
    const interno = run.slice(abre.length, -"</w:r>".length).replace(rPr, "");
    if (!/<w:t[ >]|<w:tab\/>/.test(interno)) return run;
    let out = "";
    let resto = 0;
    const pedaco = (conteudo: string, rp = rPr) => `${abre}${rp}${conteudo}</w:r>`;
    for (const { 0: tok, 1: txt, index: i } of interno.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:footnoteReference [^>]*\/>/g)) {
      const outro = interno.slice(resto, i);
      if (outro.trim()) out += pedaco(outro);
      resto = i + tok.length;
      const texto = tok.startsWith("<w:t") ? decodificar(txt ?? "") : tok === "<w:tab/>" ? " " : "";
      if (!texto) {
        out += pedaco(tok);
        continue;
      }
      const cortes = [...new Set([pos, pos + texto.length, ...notas.flatMap((n) => [n.inicio, n.fim]).filter((x) => x > pos && x < pos + texto.length)])].sort((a, b) => a - b);
      if (pos === 0) out += incluir(0, rPr, abre);
      for (let k = 0; k < cortes.length - 1; k++) {
        const a = cortes[k]!;
        const b = cortes[k + 1]!;
        const del = excluida(a, b);
        const trecho = texto.slice(a - pos, b - pos);
        const parte = tok === "<w:tab/>" ? tok : del ? `<w:delText xml:space="preserve">${esc(trecho)}</w:delText>` : `<w:t xml:space="preserve">${esc(trecho)}</w:t>`;
        const run = del && aplicar ? "" : del ? `<w:del ${quem(del)}>${pedaco(parte)}</w:del>` : pedaco(parte, grifado(a, b) ? grifar(rPr) : rPr);
        out += inicio(a) + run + incluir(b, rPr, abre) + fim(b);
      }
      pos += texto.length;
    }
    const sobra = interno.slice(resto);
    if (sobra.trim()) out += pedaco(sobra);
    return out;
  });
  // Segurança: comentário cuja posição não foi achada fica no fim do parágrafo (o Word não aceita comentário solto).
  const faltam = comentadas
    .map((n) => (abertas.has(n.id) ? "" : n.ids.map((i) => `<w:commentRangeStart w:id="${i}"/>`).join("")) + (fechadas.has(n.id) ? "" : n.ids.map((i) => `<w:commentRangeEnd w:id="${i}"/><w:r><w:commentReference w:id="${i}"/></w:r>`).join("")))
    .join("");
  if (faltam) saida = saida.replace(/<\/w:p>$/, `${faltam}</w:p>`);
  return saida;
}

const lerZip = (bytes: Uint8Array) => {
  let total = 0;
  return unzipSync(bytes, {
    filter: (f) => {
      entradaHonesta(f);
      total += Math.max(f.size, f.originalSize);
      if (total > 100_000_000) throw new Error("arquivo grande demais");
      return true;
    },
  });
};

/** Troca os parágrafos marcados (do fim para o começo, para as posições não andarem). */
function marcarDoc(doc: string, posicoes: Map<number, [number, number]>, marcas: (Marca & { p: number })[], data: string, aplicar: boolean) {
  let novo = doc;
  const blocos = [...new Set(marcas.map((n) => n.p))].sort((a, b) => posicoes.get(b)![0] - posicoes.get(a)![0]);
  for (const p of blocos) {
    const [a, b] = posicoes.get(p)!;
    novo = novo.slice(0, a) + comentarParagrafo(novo.slice(a, b), marcas.filter((n) => n.p === p), data, aplicar) + novo.slice(b);
  }
  return novo;
}
const valida = (posicoes: Map<number, [number, number]>) => (n: NotaWord) => posicoes.has(n.p) && (n.tipo === "troca" ? n.inicio <= n.fim && (n.inicio < n.fim || !!n.sugestao) : n.inicio < n.fim);

/** Word com a revisão dos organizadores: grifo amarelo + balão de comentário (com respostas) e sugestões como alterações controladas. */
export function comentarDocx(bytes: Uint8Array, notas: NotaWord[], data: string): Uint8Array {
  const todos = lerZip(bytes);
  const td = new TextDecoder();
  const te = new TextEncoder();
  const { doc, posicoes } = ler(bytes);
  let antigos = todos["word/comments.xml"] ? td.decode(todos["word/comments.xml"]) : "";
  let id = Math.max(-1, ...[...antigos.matchAll(/<w:comment [^>]*w:id="(\d+)"/g)].map((m) => Number(m[1]))) + 1;
  // Recusadas não vão para o Word; troca sem comentário nem resposta não precisa de balão.
  const validas = notas.filter((n) => n.estado !== "recusada").filter(valida(posicoes));
  if (!validas.length) return bytes;
  type Bal = { id: number; autor: string; texto: string; pai?: number };
  const baloes: Bal[] = [];
  const marcas = validas.map((n) => {
    const troca = n.tipo === "troca";
    const resp = n.respostas ?? [];
    const ids: number[] = [];
    if (!troca || n.comentario || resp.length) {
      const pai = id++;
      ids.push(pai);
      baloes.push({ id: pai, autor: n.autor, texto: n.comentario || (n.sugestao ? `Sugestão: ${n.sugestao}` : "Sugestão: excluir o trecho") });
      for (const r of resp) {
        ids.push(id);
        baloes.push({ id: id++, autor: r.autor, texto: r.texto, pai });
      }
    }
    return { id: ids[0] ?? -1 - baloes.length - Math.random(), p: n.p, inicio: n.inicio, fim: n.fim, troca, sugestao: troca ? (n.sugestao ?? "") : "", autor: n.autor, ids };
  });
  const novo = marcarDoc(doc, posicoes, marcas, data, false);
  const iniciais = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]!.toUpperCase()).join("") || "O";
  const paraId = (i: number) => (0x10000000 + i).toString(16).toUpperCase();
  const itens = baloes
    .map((n) => {
      const linhas = n.texto.split("\n");
      return (
        `<w:comment w:id="${n.id}" w:author="${attr(n.autor)}" w:date="${data}" w:initials="${attr(iniciais(n.autor))}">` +
        linhas.map((l, k) => `<w:p${k === linhas.length - 1 ? ` w14:paraId="${paraId(n.id)}"` : ""}><w:r><w:t xml:space="preserve">${esc(l)}</w:t></w:r></w:p>`).join("") +
        "</w:comment>"
      );
    })
    .join("");
  const NS_W14 = 'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"';
  if (antigos && !antigos.includes("xmlns:w14=")) antigos = antigos.replace(/<w:comments\b/, `<w:comments ${NS_W14}`);
  const comentarios = antigos ? antigos.replace("</w:comments>", `${itens}</w:comments>`) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="${NS_W}" ${NS_W14}>${itens}</w:comments>`;
  // Respostas em fio, como no Word (commentsExtended liga cada resposta ao balão de origem).
  const ext = baloes.map((n) => `<w15:commentEx w15:paraId="${paraId(n.id)}"${n.pai !== undefined ? ` w15:paraIdParent="${paraId(n.pai)}"` : ""} w15:done="0"/>`).join("");
  const EXT = "word/commentsExtended.xml";
  const antigoExt = todos[EXT] ? td.decode(todos[EXT]) : "";
  const extXml = antigoExt
    ? antigoExt.replace("</w15:commentsEx>", `${ext}</w15:commentsEx>`)
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w15:commentsEx xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml">${ext}</w15:commentsEx>`;

  const REL = "word/_rels/document.xml.rels";
  let rels = todos[REL] ? td.decode(todos[REL]) : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  if (!/Target="comments\.xml"/.test(rels))
    rels = rels.replace("</Relationships>", '<Relationship Id="rIdWolfComentarios" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/></Relationships>');
  if (!/Target="commentsExtended\.xml"/.test(rels))
    rels = rels.replace("</Relationships>", '<Relationship Id="rIdWolfComentariosExt" Type="http://schemas.microsoft.com/office/2011/relationships/commentsExtended" Target="commentsExtended.xml"/></Relationships>');
  let tipos = td.decode(todos["[Content_Types].xml"] ?? new Uint8Array());
  if (!tipos.includes('PartName="/word/comments.xml"'))
    tipos = tipos.replace("</Types>", '<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/></Types>');
  if (!tipos.includes('PartName="/word/commentsExtended.xml"'))
    tipos = tipos.replace("</Types>", '<Override PartName="/word/commentsExtended.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml"/></Types>');

  return zipSync({ ...todos, "word/document.xml": te.encode(novo), "word/comments.xml": te.encode(comentarios), [EXT]: te.encode(extXml), [REL]: te.encode(rels), "[Content_Types].xml": te.encode(tipos) });
}

/** Nova versão do Word com as sugestões aceitas já aplicadas (sem marcas de revisão nem comentários). */
export function aplicarTrocasDocx(bytes: Uint8Array, trocas: NotaWord[]): Uint8Array {
  const { doc, posicoes } = ler(bytes);
  const marcas = trocas
    .filter((n) => n.tipo === "troca")
    .filter(valida(posicoes))
    .map((n, k) => ({ id: -1 - k, p: n.p, inicio: n.inicio, fim: n.fim, troca: true, sugestao: n.sugestao ?? "", autor: n.autor, ids: [] }));
  if (!marcas.length) return bytes;
  return zipSync({ ...lerZip(bytes), "word/document.xml": new TextEncoder().encode(marcarDoc(doc, posicoes, marcas, "", true)) });
}
