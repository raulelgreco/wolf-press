/**
 * Markdown seguro (REQ-485): o texto vira uma árvore e depois elementos React. Nunca há HTML cru
 * (sem dangerouslySetInnerHTML): `<script>` digitado aparece como texto. Subconjunto suportado:
 * ## e ### títulos, parágrafos, listas (- e 1.), citação (>), **negrito**, *itálico*, `código` e
 * [links](https://…) só com https ou caminho interno (/pt-BR/…, sem //) quando a página liga `internalLinks` (só docs oficiais). Títulos ganham id para âncora.
 * F8-04: bloco de código (```), citação de várias linhas e imagem só do próprio site:
 * uma linha `![descrição](/api/media/<uuid>)`. Imagem externa nunca carrega (sem rastreio por pixel).
 */
import { IconeCartao } from "./components/icone-cartao";
import { Fragment, useEffect, useState, type ReactNode } from "react";

const headingId = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] }
  | { t: "br" };
export type Block =
  | { t: "h2" | "h3" | "p" | "quote"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "pre"; v: string }
  | { t: "img"; alt: string; id: string };

const MEDIA_IMG = /^!\[([^\]]{0,200})\]\(\/api\/media\/([0-9a-f-]{36})\)$/;

const SAFE_URL = /^https:\/\/[^\s<>"']+$/;
const INTERNAL = /^\/(?!\/)[A-Za-z0-9/_.#-]*$/;

export function parseInline(src: string, internal = false): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ t: "text", v: buf });
    buf = "";
  };
  for (let i = 0; i < src.length;) {
    const rest = src.slice(i);
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^`([^`]+)`/))) {
      flush();
      out.push({ t: "code", v: m[1] ?? "" });
    } else if ((m = rest.match(/^\*\*(.+?)\*\*/))) {
      flush();
      out.push({ t: "strong", c: parseInline(m[1] ?? "", internal) });
    } else if ((m = rest.match(/^\*([^*]+)\*/))) {
      flush();
      out.push({ t: "em", c: parseInline(m[1] ?? "", internal) });
    } else if ((m = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/))) {
      flush();
      const href = m[2] ?? "";
      // Link sem https (javascript:, data:, http:, relativo) vira só o texto.
      if (SAFE_URL.test(href) || (internal && INTERNAL.test(href)))
        out.push({ t: "link", href, c: parseInline(m[1] ?? "", internal) });
      else out.push(...parseInline(m[1] ?? "", internal));
    } else {
      buf += src[i];
      i += 1;
      continue;
    }
    i += m[0].length;
  }
  flush();
  return out;
}

export function parseMarkdown(src: string, internal = false): Block[] {
  const blocks: Block[] = [];
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  const endPara = () => {
    if (para.length) blocks.push({ t: "p", c: parseInline(para.join(" "), internal) });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? "").trimEnd();
    let m: RegExpMatchArray | null;
    if (!line.trim()) endPara();
    else if (/^```/.test(line)) {
      // Bloco de código: tudo até o ``` seguinte é texto cru (sem fechamento, vai até o fim).
      endPara();
      const code: string[] = [];
      while (++i < lines.length && !/^```/.test(lines[i] ?? "")) code.push(lines[i] ?? "");
      blocks.push({ t: "pre", v: code.join("\n") });
    } else if ((m = line.trim().match(MEDIA_IMG))) {
      endPara();
      blocks.push({ t: "img", alt: m[1] ?? "", id: m[2] ?? "" });
    } else if ((m = line.match(/^(#{2,3})\s+(.+)$/))) {
      endPara();
      blocks.push({ t: m[1] === "##" ? "h2" : "h3", c: parseInline(m[2] ?? "", internal) });
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      endPara();
      // Linhas seguidas com > formam uma citação só, com quebra de linha entre elas.
      const c = parseInline(m[1] ?? "", internal);
      while (i + 1 < lines.length && /^>/.test(lines[i + 1] ?? "")) {
        i++;
        c.push({ t: "br" }, ...parseInline((lines[i] ?? "").replace(/^>\s?/, "").trimEnd(), internal));
      }
      blocks.push({ t: "quote", c });
    } else if (/^(-|\d+\.)\s+/.test(line)) {
      endPara();
      const ordered = /^\d+\./.test(line);
      const items: Inline[][] = [];
      while (i < lines.length && (ordered ? /^\d+\.\s+/ : /^-\s+/).test(lines[i] ?? "")) {
        items.push(parseInline((lines[i] ?? "").replace(/^(-|\d+\.)\s+/, ""), internal));
        i++;
      }
      i--;
      blocks.push({ t: ordered ? "ol" : "ul", items });
    } else para.push(line.trim());
  }
  endPara();
  return blocks;
}

function renderInline(nodes: Inline[]): ReactNode {
  return nodes.map((n, i) => {
    if (n.t === "text") return <Fragment key={i}>{n.v}</Fragment>;
    if (n.t === "br") return <br key={i} />;
    if (n.t === "code") return <code key={i}>{n.v}</code>;
    if (n.t === "strong" || n.t === "em") {
      const Tag = n.t;
      return <Tag key={i}>{renderInline(n.c)}</Tag>;
    }
    if (n.href.startsWith("/"))
      return (
        <a key={i} href={n.href}>
          {renderInline(n.c)}
        </a>
      );
    return (
      <a key={i} href={n.href} rel="noopener noreferrer nofollow" target="_blank">
        {renderInline(n.c)}
      </a>
    );
  });
}

// Tira o ":" e o espaço que sobram depois do título do cartão ("**Título:** texto").
const trimStart = (nodes: Inline[]): Inline[] => {
  const [first, ...rest] = nodes;
  return first?.t === "text" ? [{ t: "text", v: first.v.replace(/^[\s:—–-]+/, "") }, ...rest] : nodes;
};

// "**Título:**" no cartão vira só "Título".
const semDoisPontos = (nodes: Inline[]): Inline[] => {
  const last = nodes[nodes.length - 1];
  return last?.t === "text" ? [...nodes.slice(0, -1), { t: "text", v: last.v.replace(/\s*:\s*$/, "") }] : nodes;
};

const plain = (nodes: Inline[]): string =>
  nodes.map((n) => (n.t === "text" || n.t === "code" ? n.v : n.t === "br" ? " " : plain(n.c))).join("");

// Legendas já pedidas nesta visita (uma pergunta por imagem).
const legendas = new Map<string, Promise<string>>();
const legendaDe = (id: string) => {
  if (!legendas.has(id))
    legendas.set(id, fetch(`/api/media/${encodeURIComponent(id)}/legenda`).then((r) => (r.ok ? (r.json() as Promise<{ legenda?: string }>) : { legenda: "" })).then((d) => d.legenda ?? "", () => ""));
  return legendas.get(id)!;
};

/** Imagem do texto: legenda da Mídia; sem ela, o texto alternativo (como antes). */
function Figura({ id, alt, src }: { id: string; alt: string; src: string }) {
  const [daMidia, setDaMidia] = useState("");
  useEffect(() => {
    let vivo = true;
    void legendaDe(id).then((l) => vivo && setDaMidia(l));
    return () => {
      vivo = false;
    };
  }, [id]);
  // Largura e altura automáticas com limites: a imagem nunca estica nem achata.
  const legenda = daMidia || (alt && alt !== "Descreva a imagem" ? alt : "");
  return (
    <figure className="figura">
      <img src={src} alt={alt} loading="lazy" className="mx-auto h-auto max-h-[44rem] w-auto max-w-full rounded-2xl" />
      {legenda && <figcaption>{legenda}</figcaption>}
    </figure>
  );
}

export function Markdown({
  source,
  className,
  internalLinks = false,
  imageSrc,
  icones = false,
}: {
  source: string;
  className?: string;
  internalLinks?: boolean;
  /** Cartões com ícone escolhido pelo assunto do título. */
  icones?: boolean;
  /** Prévia do editor: imagem recém-enviada ainda não é pública; mostra a cópia local. */
  imageSrc?: (id: string) => string | undefined;
}) {
  const ids = new Map<string, number>();
  const idFor = (c: Inline[]) => {
    const base = headingId(plain(c));
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
  return (
    <div className={className}>
      {parseMarkdown(source, internalLinks).map((b, i) => {
        if (b.t === "pre")
          return (
            <pre key={i} className="overflow-x-auto">
              <code>{b.v}</code>
            </pre>
          );
        if (b.t === "img") {
          // Largura e altura automáticas com limites: a imagem nunca estica nem achata.
          return <Figura key={i} id={b.id} alt={b.alt} src={imageSrc?.(b.id) ?? `/api/media/${b.id}`} />;
        }
        if ("items" in b) {
          const List = b.t;
          // Lista em que todo item começa com **negrito** vira cartões; se os negritos são números, vira painel de números.
          const cartoes = b.t === "ul" && b.items.length > 1 && b.items.every((it) => it[0]?.t === "strong");
          if (cartoes) {
            const numeros = b.items.every((it) => /^[\d.,+%~×x≥<>]+$/.test(plain([it[0]!]).trim()));
            return (
              <ul key={i} className={numeros ? "numeros" : "cartoes"}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    {icones && !numeros && <IconeCartao titulo={plain([it[0]!])} />}
                    <strong>{renderInline(semDoisPontos((it[0] as { c: Inline[] }).c))}</strong>
                    <span>{renderInline(trimStart(it.slice(1)))}</span>
                  </li>
                ))}
              </ul>
            );
          }
          return (
            <List key={i}>
              {b.items.map((it, j) => (
                <li key={j}>{renderInline(it)}</li>
              ))}
            </List>
          );
        }
        if (b.t === "h2" || b.t === "h3") {
          const H = b.t;
          return (
            <H key={i} id={idFor(b.c)} className="scroll-mt-24">
              {renderInline(b.c)}
            </H>
          );
        }
        const Tag = b.t === "quote" ? "blockquote" : b.t;
        return <Tag key={i}>{renderInline(b.c)}</Tag>;
      })}
    </div>
  );
}
