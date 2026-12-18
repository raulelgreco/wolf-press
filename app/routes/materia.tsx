import { useEffect, useRef } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/materia";
import { api, ApiError, fmtData, mediaUrl, qLang, tituloSite, type Post } from "../api";
import { useT, langDoCaminho } from "../i18n";
import { nomesTema } from "../temas";
import { corDaCategoria, useCategorias } from "../components/tema";
import { Emblema } from "../components/identidade";
import { Markdown } from "../markdown";
import { Reacoes } from "../components/reacoes";

export async function clientLoader({ params: p, request }: Route.ClientLoaderArgs) {
  const params = { ...p, lang: langDoCaminho(new URL(request.url).pathname) };
  try {
    const [p, outras] = await Promise.all([
      api<Post>(`/posts/${encodeURIComponent(params.slug)}${qLang(params.lang)}`),
      api<{ posts: Post[] }>(`/posts?limit=6${qLang(params.lang, "&")}`).catch(() => ({ posts: [] as Post[] })),
    ]);
    return { ...p, outras: outras.posts.filter((o) => o.slug !== params.slug).slice(0, 5) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) throw new Response("", { status: 404 });
    throw e;
  }
}

export function meta({ loaderData, matches }: Route.MetaArgs) {
  return loaderData
    ? [{ title: tituloSite(loaderData.seo?.title || loaderData.title, matches) }]
    : [{ title: "Matéria" }];
}

/** Barra de leitura no topo: scaleX ligado à rolagem, escrito direto no elemento. */
function Progresso() {
  const barra = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const up = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      barra.current?.style.setProperty("transform", `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`);
    };
    const on = () => (raf ||= requestAnimationFrame(up));
    up();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return <div ref={barra} aria-hidden className="fixed inset-x-0 top-0 z-40 h-1 origin-left scale-x-0 bg-lima" />;
}

export default function Materia({ loaderData: p }: Route.ComponentProps) {
  const { t, to, locale, lang } = useT();
  const categorias = useCategorias();
  const tema = nomesTema(categorias, p.tema, p.subtema, lang);
  return (
    <article className="pb-10">
      <Progresso />
      <header className="container-site pt-10 sm:pt-16">
        <Link to={to("/")} viewTransition className="surgir link text-sm font-medium text-terra/80">
          {t.todasNoticias}
        </Link>
        <p className="surgir mt-8 flex flex-wrap items-center gap-2 text-sm font-semibold" style={{ ["--d" as string]: "60ms" }}>
          <time dateTime={p.publishedAt ?? undefined} className="rounded-full bg-lima px-3 py-1 text-terra-escura">
            {fmtData(p.publishedAt, undefined, locale)}
          </time>
          {tema && p.tema && <span className={`rounded-full px-3 py-1 ${corDaCategoria(categorias, p.tema)}`}>{tema.tema}</span>}
          {tema?.subtema && <span className="rounded-full border border-mar/40 px-3 py-1 text-mar-escuro">{tema.subtema}</span>}
        </p>
        <h1
          className="mt-5 text-[clamp(2.2rem,5.5vw,4.75rem)] font-bold leading-[1] tracking-[-0.035em] text-pretty [font-stretch:88%]"
          style={{ viewTransitionName: `titulo-${p.id}` }}
        >
          {p.title}
        </h1>
        {p.excerpt && (
          <p className="surgir mt-6 font-[family-name:var(--font-texto)] text-xl leading-relaxed text-terra text-pretty sm:text-[1.4rem]" style={{ ["--d" as string]: "150ms" }}>
            {p.excerpt}
          </p>
        )}
        <div className="surgir mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4" style={{ ["--d" as string]: "200ms" }}>
          <p className="flex items-center gap-3 text-terra">
            {p.autor?.foto ? <img src={mediaUrl(p.autor.foto)} alt="" width={40} height={40} className="size-10 rounded-full object-cover" /> : <Emblema size={40} />}
            <span>
              {t.escritaPor} <strong className="font-semibold text-terra-escura">{p.autor?.nome}</strong>
            </span>
          </p>
          <Reacoes compacto slug={p.slug} titulo={p.title} curtidas={p.curtidas} />
        </div>
      </header>
      {p.cover && (
        <div className="container-site mt-10">
          <img src={mediaUrl(p.cover)} alt="" className="aspect-[21/9] w-full rounded-[1.75rem] object-cover" style={{ viewTransitionName: `capa-${p.id}` }} />
        </div>
      )}
      <div className="container-site mt-12 grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-8">
          <Markdown source={p.body} className="prosa prosa-materia surgir" />
          <Reacoes slug={p.slug} titulo={p.title} curtidas={p.curtidas} />
          {lang !== "pt" && <p className="mt-10 text-sm text-terra/85">{t.traducaoAviso}</p>}
        </div>
        {p.outras.length > 0 && (
          <aside aria-labelledby="leia-tambem" className="lg:sticky lg:top-32 lg:col-span-4 lg:self-start">
            <h2 id="leia-tambem" className="titulo-secao">
              {t.leiaTambem}
            </h2>
            <ul className="mt-5">
              {p.outras.map((o) => (
                <li key={o.id}>
                  <Link to={to(`/materias/${o.slug}`)} viewTransition className="group grid grid-cols-[5.5rem_1fr] items-center gap-4 border-b border-linha py-4">
                    <span className="aspect-square overflow-hidden rounded-xl bg-creme">
                      {o.cover && <img src={mediaUrl(o.cover)} alt="" loading="lazy" className="size-full object-cover" />}
                    </span>
                    <span>
                      <span className="block font-semibold leading-snug text-terra-escura">
                        <span className="grifo">{o.title}</span>
                      </span>
                      <span className="mt-1 block text-sm text-terra/85">{fmtData(o.publishedAt, { day: "numeric", month: "short", year: "numeric" }, locale)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </article>
  );
}
