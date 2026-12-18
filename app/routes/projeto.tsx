import { Link } from "react-router";
import type { Route } from "./+types/projeto";
import { api, enderecoProjeto, mediaUrl, primeiroParagrafo, qLang, tituloSite, type Item } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Mascote } from "../components/marca";
import { Reveal } from "../components/reveal";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const lista = await api<Item[]>(`/items/projeto${qLang(params.lang)}`);
  const it = lista.find((x) => x.slug === params.slug || x.id === params.slug);
  if (!it) throw new Response("", { status: 404 });
  return { it, outros: lista.filter((x) => x.id !== it.id).slice(0, 3) };
}

export function meta({ loaderData, matches }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Projeto" }];
  return [{ title: tituloSite(loaderData.it.seo?.title || loaderData.it.title, matches) }];
}

const d = (ms: number) => ({ ["--d" as string]: `${ms}ms` });

export default function Projeto({ loaderData: { it, outros } }: Route.ComponentProps) {
  const { t, to } = useT();
  const { texto: abertura, resto } = primeiroParagrafo(it.body);
  return (
    <article className="pb-16">
      <div className="container-site pt-8 sm:pt-12">
        <Link to={to("/projetos")} viewTransition className="surgir link text-sm font-medium text-terra/80">
          {t.todosProjetos}
        </Link>
        {/* Capa: a mesma do cartão, que "voa" até aqui com a transição de página. A proporção 2:1 nunca corta nem estica. */}
        <div
          className="mt-6 aspect-[2/1] overflow-hidden rounded-[2rem] bg-terra-escura shadow-[0_40px_80px_-48px_rgb(59_51_39/0.6)]"
          style={{ viewTransitionName: `capa-projeto-${it.id}` }}
        >
          {it.image && <img src={mediaUrl(it.image)} alt={it.title} className="size-full object-cover" />}
        </div>
      </div>

      <header className="container-site mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {it.subtitle && (
            <p className="surgir inline-block rounded-full bg-lima px-3 py-1 text-sm font-semibold text-terra-escura" style={d(60)}>
              {it.subtitle}
            </p>
          )}
          <h1 className="mt-5 text-[clamp(2.6rem,6.5vw,5.5rem)] font-bold leading-[0.95] tracking-[-0.04em] text-balance [font-stretch:86%]">
            <span className="mascara">
              <span style={d(120)}>{it.title}</span>
            </span>
          </h1>
          {abertura && (
            <p className="surgir mt-6 font-[family-name:var(--font-texto)] text-[1.15rem] sm:text-[1.35rem] leading-relaxed text-terra" style={d(220)}>
              {abertura}
            </p>
          )}
        </div>
        <aside className="surgir lg:col-span-4 lg:pt-10" style={d(300)}>
          <div className="relative overflow-hidden rounded-[1.75rem] bg-creme p-7">
            <Mascote size={96} pose="acena" className="absolute -right-2 -bottom-3" />
            <dl className="relative grid gap-4 pr-20">
              {it.date && (
                <div>
                  <dt className="text-sm text-terra/85">{t.ano}</dt>
                  <dd className="text-xl font-semibold text-terra-escura">{it.date}</dd>
                </div>
              )}
            </dl>
            {it.url && (
              <a href={it.url} target="_blank" rel="noopener noreferrer" className="btn btn-lima relative mt-6">
                {t.visitarSite}
                <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M5 11 11 5M6 5h5v5" />
                </svg>
              </a>
            )}
          </div>
        </aside>
      </header>

      {resto && (
        <div className="container-site mt-12">
          <Markdown source={resto} className="prosa prosa-projeto" />
        </div>
      )}

      {outros.length > 0 && (
        <section aria-labelledby="outros" className="container-site mt-24">
          <h2 id="outros" className="titulo-secao">
            {t.outrosProjetos}
          </h2>
          <Reveal as="ul" className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {outros.map((o) => (
              <li key={o.id}>
                <Link to={to(enderecoProjeto(o))} viewTransition className="group block transition-transform duration-200 active:scale-[0.99]">
                  <div className="aspect-[2/1] overflow-hidden rounded-2xl bg-creme" style={{ viewTransitionName: `capa-projeto-${o.id}` }}>
                    {o.image && <img src={mediaUrl(o.image)} alt="" loading="lazy" className="size-full object-cover" />}
                  </div>
                  <h3 className="mt-4 text-xl font-bold leading-snug">
                    <span className="grifo">{o.title}</span>
                  </h3>
                  {o.subtitle && <p className="mt-1 text-sm text-mar-escuro">{o.subtitle}</p>}
                </Link>
              </li>
            ))}
          </Reveal>
        </section>
      )}
    </article>
  );
}
