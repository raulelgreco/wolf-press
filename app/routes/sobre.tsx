import { useEffect, useRef, useState } from "react";
import { mediaUrl, tituloSite } from "../api";
import { Markdown } from "../markdown";
import { DICT, isLang, useT } from "../i18n";
import { Titulo } from "../components/titulo";
import { Mascote } from "../components/identidade";
import { Arquimedes } from "../components/arquimedes";
import { reduzMovimento } from "../components/reveal";
import { useSite } from "./publico";

export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [{ title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].sobre, matches) }];

/** Cartão verde com o lobinho (compasso na pata) e Arquimedes desenhando no chão. Texto vem do Sobre, entre [[lobo]] e [[/lobo]]. */
function CartaoLobo({ texto }: { texto: string }) {
  return (
    <div className="cartao-lobo mt-12 grid items-center gap-8 overflow-hidden rounded-[2rem] p-7 sm:p-10 md:grid-cols-[1fr_auto]">
      <Markdown source={texto} className="prosa cartao-lobo-texto" />
      <div aria-hidden className="relative mx-auto flex items-end gap-1">
        <Arquimedes size={140} />
        <svg viewBox="0 0 120 40" className="cartao-lobo-chao absolute bottom-1 left-[34%] w-[34%]">
          <circle cx="40" cy="22" r="14" pathLength="100" />
          <path d="M70 34l18-26 18 26z" pathLength="100" />
        </svg>
        <Mascote size={150} pose="compasso" />
      </div>
    </div>
  );
}

/** Separa o trecho entre [[lobo]] e [[/lobo]] para virar o cartão. */
function partes(body: string): [string, string | null, string] {
  const m = body.match(/\n?\[\[lobo\]\]\s*\n([\s\S]*?)\n\s*\[\[\/lobo\]\]\n?/);
  if (!m || m.index === undefined) return [body, null, ""];
  return [body.slice(0, m.index), m[1]!.trim(), body.slice(m.index + m[0].length)];
}

/** Índice dos capítulos: lê os títulos já desenhados e marca o que está na tela; a marca verde desliza até ele. */
function Indice({ raiz, chave }: { raiz: React.RefObject<HTMLElement | null>; chave: string }) {
  const [caps, setCaps] = useState<{ id: string; texto: string }[]>([]);
  const [ativo, setAtivo] = useState(0);
  const lista = useRef<HTMLOListElement>(null);
  const [marca, setMarca] = useState<{ y: number; h: number } | null>(null);

  useEffect(() => {
    const hs = [...(raiz.current?.querySelectorAll<HTMLElement>(".prosa-sobre > h2") ?? [])];
    setCaps(hs.map((h) => ({ id: h.id, texto: h.textContent ?? "" })));
    // Capítulo atual = o último título que já passou de 30% da altura da tela.
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const linha = innerHeight * 0.3;
      let i = 0;
      hs.forEach((h, k) => {
        if (h.getBoundingClientRect().top <= linha) i = k;
      });
      setAtivo(i);
    };
    const onScroll = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(quadro);
    };
  }, [raiz, chave]);

  useEffect(() => {
    const li = lista.current?.querySelectorAll("li")[ativo];
    if (li) setMarca({ y: li.offsetTop, h: li.offsetHeight });
  }, [ativo, caps]);

  if (caps.length < 2) return null;
  return (
    <nav aria-label="Capítulos" className="indice-sobre">
      <ol ref={lista} className="relative">
        {marca && <span aria-hidden className="indice-marca" style={{ transform: `translateY(${marca.y}px)`, height: marca.h }} />}
        {caps.map((c, i) => (
          <li key={c.id}>
            <a
              href={`#${c.id}`}
              aria-current={i === ativo ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(c.id)?.scrollIntoView({ behavior: reduzMovimento() ? "auto" : "smooth", block: "start" });
                history.replaceState(null, "", `#${c.id}`);
              }}
              className="indice-item"
            >
              <span className="indice-num">{String(i + 1).padStart(2, "0")}</span>
              <span>{c.texto}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default function Sobre() {
  const { sobre, site } = useSite();
  const { t } = useT();
  const raiz = useRef<HTMLDivElement>(null);
  // Apresentação = o que vem antes do primeiro capítulo (## ...).
  const corte = sobre.body.indexOf("\n## ");
  const abertura = corte > 0 ? sobre.body.slice(0, corte) : "";
  const capitulos = corte > 0 ? sobre.body.slice(corte) : sobre.body;
  const [antes, cartao, depois] = partes(capitulos);
  return (
    <>
      <Titulo texto={site.tagline}>{sobre.title}</Titulo>
      <div className="container-site">
        <section className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-8">
            {sobre.lead && (
              <p className="text-[clamp(1.5rem,2.8vw,2.4rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-terra-escura text-balance">{sobre.lead}</p>
            )}
            {abertura && <Markdown source={abertura} className="prosa prosa-sobre mt-8" icones internalLinks />}
          </div>
          {sobre.photo && (
            <figure className="revelar lg:col-span-4" style={{ ["--d" as string]: "250ms" }}>
              <img src={mediaUrl(sobre.photo)} alt={t.fotoDe(site.name)} className="aspect-[4/5] w-full rounded-[1.75rem] object-cover" />
              <figcaption className="mt-3 text-center font-[family-name:var(--font-marca)] text-2xl font-bold tracking-tight text-terra-escura">Raul El Greco</figcaption>
            </figure>
          )}
        </section>

        <div className="mt-20 grid gap-10 lg:grid-cols-12 lg:gap-14">
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-32">
              <Indice raiz={raiz} chave={sobre.body} />
            </div>
          </aside>
          <div ref={raiz} className="capitulos-sobre pagina-sobre lg:col-span-9">
            <Markdown source={antes} className="prosa prosa-sobre" icones internalLinks />
            {cartao && <CartaoLobo texto={cartao} />}
            {depois && <Markdown source={depois} className="prosa prosa-sobre mt-10" icones internalLinks />}
          </div>
        </div>
      </div>
    </>
  );
}
