import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { api, fmtDia, mediaUrl, qLang, type Item, tituloSite } from "../api";
import { DICT, isLang, useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { useSecao } from "../components/menu";
import { Titulo, Vazio } from "../components/titulo";

export const clientLoader = ({ params }: { params: { lang?: string } }) =>
  api<Item[]>(`/items/palestra${qLang(params.lang)}`);
export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [{ title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].palestras, matches) }];

/** Liga data-in quando o elemento aparece na tela (uma vez). */
function useAparece<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          el.setAttribute("data-in", "");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Palestra do catálogo: foto grande de um lado, texto do outro; o lado alterna a cada cartão. */
function CartaoCatalogo({ it, n, inverte }: { it: Item; n: number; inverte: boolean }) {
  const { t, to } = useT();
  const ref = useAparece<HTMLElement>();
  return (
    <article ref={ref} className={`palestra-card group grid items-center gap-8 md:grid-cols-2 md:gap-14 ${inverte ? "palestra-inverte" : ""}`}>
      <div className={`palestra-foto relative ${inverte ? "md:order-last" : ""}`}>
        <div className="aspect-[4/3] overflow-hidden rounded-[2rem] bg-terra-escura shadow-[0_40px_80px_-40px_rgb(59_51_39/0.55)]">
          {it.image && (
            <img src={mediaUrl(it.image)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-[900ms] ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.05]" />
          )}
        </div>
        <span aria-hidden className={`palestra-numero absolute -top-7 ${inverte ? "right-2 md:-right-6" : "left-2 md:-left-6"}`}>
          {String(n).padStart(2, "0")}
        </span>
      </div>
      <div className="palestra-texto">
        {it.place && <span className="inline-block rounded-full bg-lima px-3.5 py-1 text-sm font-semibold text-terra-escura">{it.place}</span>}
        <h3 className="mt-4 text-[clamp(1.6rem,2.6vw,2.3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance">{it.title}</h3>
        {it.body && <Markdown source={it.body} className="prosa mt-5 text-[1.08rem]" />}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {it.date && (
            <span className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-mar-escuro shadow-[inset_0_0_0_1.5px_var(--color-linha)]">
              <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              {it.date}
            </span>
          )}
          <Link to={`${to("/contato")}?assunto=palestra`} className="btn">
            {t.solicitarPalestra}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Palestra realizada: linha que abre para mostrar o resumo e o link. Altura anima por grid-rows (0fr → 1fr). */
function Palestra({ it }: { it: Item }) {
  const { t, locale } = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  const temMais = !!(it.body || it.url);
  return (
    <li className="border-b border-linha">
      <button
        type="button"
        disabled={!temMais}
        aria-expanded={temMais ? open : undefined}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="group grid w-full gap-2 py-7 text-left md:grid-cols-[12rem_1fr_auto] md:items-baseline md:gap-8"
      >
        <span className="text-sm text-mar-escuro">{fmtDia(it.date, locale)}</span>
        <span>
          <span className="block text-xl font-semibold leading-snug tracking-[-0.01em] text-balance sm:text-2xl">{it.title}</span>
          <span className="mt-1 block text-terra/80">{[it.subtitle, it.place].filter(Boolean).join(", ")}</span>
        </span>
        {temMais && (
          <span
            aria-hidden
            className="relative hidden size-10 place-items-center rounded-full shadow-[inset_0_0_0_1px_var(--color-linha)] transition-transform duration-300 ease-[var(--ease-out)] group-active:scale-90 md:grid"
          >
            <span className="absolute h-px w-3.5 bg-current" />
            <span className={`absolute h-3.5 w-px bg-current transition-transform duration-300 ease-[var(--ease-out)] ${open ? "rotate-90 scale-y-0" : ""}`} />
          </span>
        )}
      </button>
      <div
        id={id}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-out)] ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        inert={!open}
      >
        <div className="overflow-hidden md:pl-[14rem]">
          <div className="pb-8">
            {it.body && <Markdown source={it.body} className="prosa text-base" />}
            {it.url && (
              <a href={it.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-6">
                {t.verGravacao}
              </a>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export default function Palestras({ loaderData }: { loaderData: Item[] }) {
  const { t } = useT();
  const sec = useSecao("palestras");
  const catalogo = loaderData.filter((i) => i.tipo === "catalogo");
  const info = loaderData.filter((i) => i.tipo === "info");
  const realizadas = loaderData.filter((i) => !i.tipo);
  // Agrupa o catálogo pelo tema (campo "subtitle"), mantendo a ordem do painel.
  const temas: [string, Item[]][] = [];
  for (const it of catalogo) {
    const g = temas.find(([nome]) => nome === it.subtitle);
    if (g) g[1].push(it);
    else temas.push([it.subtitle, [it]]);
  }
  let n = 0;
  return (
    <>
      <Titulo texto={sec.texto(t.palestrasTexto)}>{sec.nome(t.palestras)}</Titulo>
      {loaderData.length === 0 && <Vazio>{t.palestrasVazio}</Vazio>}
      {catalogo.length > 0 && (
        <section aria-labelledby="catalogo" className="container-site overflow-x-clip pb-10">
          <h2 id="catalogo" className="titulo-secao">
            {t.catalogoPalestras}
          </h2>
          {temas.map(([tema, itens]) => (
            <div key={tema} className="mt-16">
              {tema && <p className="palestra-tema">{tema}</p>}
              <div className="mt-12 grid gap-24 md:gap-32">
                {itens.map((it) => {
                  n += 1;
                  return <CartaoCatalogo key={it.id} it={it} n={n} inverte={n % 2 === 0} />;
                })}
              </div>
            </div>
          ))}
        </section>
      )}
      {info.map((it) => (
        <section key={it.id} className="container-site py-16">
          <Reveal className="rounded-[2rem] bg-terra-escura p-8 md:p-14">
            <h2 className="text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold !text-lima">{it.title}</h2>
            {it.body && <Markdown source={it.body} className="prosa prosa-escura mt-6" />}
          </Reveal>
        </section>
      ))}
      {realizadas.length > 0 && (
        <section aria-labelledby="realizadas" className="container-site pb-16">
          {catalogo.length > 0 && (
            <h2 id="realizadas" className="titulo-secao mb-8">
              {t.palestrasRealizadas}
            </h2>
          )}
          <Reveal as="ul" className="border-t border-linha">
            {realizadas.map((it) => (
              <Palestra key={it.id} it={it} />
            ))}
          </Reveal>
        </section>
      )}
    </>
  );
}
