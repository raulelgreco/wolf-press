/**
 * Reescritor de HTML da tomada Node: imita o HTMLRewriter da Cloudflare só no que worker/seo.ts usa
 * (seletor por nome de etiqueta ou "etiqueta[atrib="valor"]"; setAttribute, removeAttribute, append com html).
 * Limite conhecido: trabalha sobre o texto inteiro da página (index.html pequeno) e só acha etiquetas de abertura fora de <script>;
 * se as regras crescerem (seletores compostos, texto), trocar por um analisador de HTML de verdade.
 */
type Elemento = {
  setAttribute(nome: string, valor: string): void;
  removeAttribute(nome: string): void;
  append(conteudo: string, op?: { html?: boolean }): void;
};
type Regra = {
  etiqueta: string;
  atrib?: [string, string];
  element: (e: Elemento) => void;
};

const escAtrib = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const escTexto = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ATRIB = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

export class ReescritorHtml {
  private regras: Regra[] = [];

  on(seletor: string, h: { element: (e: Elemento) => void }) {
    const m = /^([a-z0-9]+)(?:\[([a-z-]+)="([^"]*)"\])?$/i.exec(seletor);
    if (!m) throw new Error(`Seletor não suportado no Node: ${seletor}`);
    this.regras.push({
      etiqueta: m[1]!.toLowerCase(),
      atrib: m[2] ? [m[2], m[3]!] : undefined,
      element: h.element,
    });
    return this;
  }

  transform(res: Response): Response {
    const corpo = res.text().then((t) => this.reescrever(t));
    const h = new Headers(res.headers);
    h.delete("content-length");
    const stream = new ReadableStream({
      async start(c) {
        c.enqueue(new TextEncoder().encode(await corpo));
        c.close();
      },
    });
    return new Response(stream, {
      status: res.status,
      statusText: res.statusText,
      headers: h,
    });
  }

  reescrever(html: string): string {
    const anexos = new Map<string, string>(); // etiqueta → conteúdo a pôr antes do seu fechamento
    const saida = html.replace(
      /<script\b[^>]*>[\s\S]*?<\/script>|<([a-z][a-z0-9]*)(\s[^>]*?)?(\/?)>/gi,
      (todo, nome?: string, resto = "", barra = "") => {
        // <script>…</script> inteiro: só a etiqueta de abertura passa pelas regras; o conteúdo fica intacto.
        if (!nome) {
          const [abre, n, r = ""] = /^<(script)(\s[^>]*?)?>/i.exec(todo)!;
          return (
            this.abertura(abre, n!, r, "", anexos) + todo.slice(abre.length)
          );
        }
        return this.abertura(todo, nome, resto, barra, anexos);
      },
    );
    // Conteúdo anexado entra antes do fechamento da etiqueta (head e body aparecem uma vez na página).
    let r = saida;
    for (const [etiqueta, conteudo] of anexos) {
      const i = r.toLowerCase().lastIndexOf(`</${etiqueta}>`);
      if (i >= 0) r = r.slice(0, i) + conteudo + r.slice(i);
    }
    return r;
  }

  /** Aplica as regras a uma etiqueta de abertura; devolve a etiqueta (igual, se nada mudou). */
  private abertura(
    todo: string,
    nome: string,
    resto: string,
    barra: string,
    anexos: Map<string, string>,
  ): string {
    const etiqueta = nome.toLowerCase();
    const regras = this.regras.filter((r) => r.etiqueta === etiqueta);
    if (!regras.length) return todo;
    const atribs: [string, string | null][] = [...resto.matchAll(ATRIB)].map(
      (a) => [a[1]!, a[2] ?? a[3] ?? a[4] ?? null],
    );
    let mudou = false;
    const el: Elemento = {
      setAttribute(n, v) {
        const i = atribs.findIndex(
          ([k]) => k.toLowerCase() === n.toLowerCase(),
        );
        if (i >= 0) atribs[i] = [atribs[i]![0], v];
        else atribs.push([n, v]);
        mudou = true;
      },
      removeAttribute(n) {
        const i = atribs.findIndex(
          ([k]) => k.toLowerCase() === n.toLowerCase(),
        );
        if (i >= 0) (atribs.splice(i, 1), (mudou = true));
      },
      append(conteudo, op) {
        anexos.set(
          etiqueta,
          (anexos.get(etiqueta) ?? "") +
            (op?.html ? conteudo : escTexto(conteudo)),
        );
      },
    };
    for (const r of regras) {
      const valor =
        r.atrib && atribs.find(([k]) => k.toLowerCase() === r.atrib![0])?.[1];
      if (!r.atrib || valor === r.atrib[1]) r.element(el);
    }
    if (!mudou) return todo;
    // Como a Cloudflare: etiqueta reescrita que se fecha sozinha sai com " />".
    return `<${nome}${atribs.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${escAtrib(v)}"`)).join("")}${barra ? " /" : ""}>`;
  }
}
