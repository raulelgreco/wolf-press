import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/home";
import { api, fmtData, mediaUrl, qLang, type Post } from "../api";
import { Assunto } from "../components/tema";
import { useT, langDoCaminho } from "../i18n";
import { Logo, Mascote } from "../components/marca";
import { Emblema } from "../components/identidade";
import { Reveal } from "../components/reveal";
import { useSite } from "./publico";
import { EXT } from "../extensoes";

type Lista = { posts: Post[]; more: boolean };
type Dados = Lista & { lidas: Post[] };
const PRIMEIRA = 15;
const PAGINA = 9;

export async function clientLoader({ request }: Route.ClientLoaderArgs): Promise<Dados | { proprio: unknown }> {
  const params = { lang: langDoCaminho(new URL(request.url).pathname) };
  if (EXT.Inicio) return { proprio: await EXT.carregarInicio?.(params.lang) };
  const [lista, lidas] = await Promise.all([
    api<Lista>(`/posts?limit=${PRIMEIRA}${qLang(params.lang, "&")}`),
    api<Post[]>(`/posts-mais-lidas${qLang(params.lang)}`),
  ]);
  return { ...lista, lidas };
}

export const meta = ({ matches }: { matches: readonly unknown[] }) => {
  type M = { data?: { site?: { name: string; tagline: string } }; loaderData?: { site?: { name: string; tagline: string } } } | undefined;
  const s = (matches as M[]).map((m) => m?.loaderData ?? m?.data).find((d) => d?.site)?.site;
  return [{ title: s ? (s.tagline ? `${s.name} — ${s.tagline}` : s.name) : "Wolf Press" }];
};

const curta = { day: "numeric", month: "short", year: "numeric" } as const;
const d = (ms: number) => ({ ["--d" as string]: `${ms}ms` });

/** Faixa de últimas notícias correndo. Decoração: não tem nome de transição nem foco duplicado. */
function Letreiro({ posts }: { posts: Post[] }) {
  const { t, to } = useT();
  const itens = (copia: boolean) =>
    posts.map((p) => (
      <li key={p.id + copia} className="flex items-center">
        <Link to={to(`/materias/${p.slug}`)} viewTransition tabIndex={copia ? -1 : undefined} className="link whitespace-nowrap px-6 font-medium text-terra-escura">
          {p.title}
        </Link>
        <span aria-hidden className="size-1.5 rounded-full bg-mar" />
      </li>
    ));
  return (
    <div className="surgir border-b border-linha" style={d(500)}>
      <div className="container-site flex h-12 items-center gap-4">
        <span className="shrink-0 rounded-full bg-terra-escura px-3 py-1 text-sm font-semibold text-lima">{t.ultimas}</span>
        <div className="letreiro min-w-0 flex-1 overflow-hidden">
          <div className="letreiro-trilho" style={{ ["--duracao" as string]: `${posts.length * 7}s` }}>
            <ul className="flex">{itens(false)}</ul>
            <ul className="flex" aria-hidden>
              {itens(true)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// `primeira`: a foto do destaque é o maior elemento da tela; carrega antes de tudo (o servidor também a anuncia no <head>).
function Capa({ p, className = "", sizes, primeira = false }: { p: Post; className?: string; sizes?: string; primeira?: boolean }) {
  return p.cover ? (
    <img
      src={mediaUrl(p.cover)}
      alt=""
      loading={primeira ? "eager" : "lazy"}
      fetchPriority={primeira ? "high" : undefined}
      sizes={sizes}
      className={`size-full object-cover transition-transform duration-700 ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.04] ${className}`}
      style={{ viewTransitionName: `capa-${p.id}` }}
    />
  ) : (
    // Sem capa: um bloco da paleta com o lobo marcado d'água, para a grade não ficar com buraco.
    <span className={`grid size-full place-items-center bg-creme ${className}`}>
      <Emblema size={72} className="opacity-50" />
    </span>
  );
}

function Destaque({ p }: { p: Post }) {
  const { to, locale } = useT();
  return (
    <article className="group relative lg:col-span-7">
      <Link to={to(`/materias/${p.slug}`)} viewTransition className="block h-full overflow-hidden rounded-[1.75rem] transition-transform duration-200 ease-[var(--ease-out)] active:scale-[0.99]">
        <div className="revelar relative h-full min-h-[22rem] sm:min-h-[28rem] lg:min-h-[36rem]" style={d(80)}>
          <Capa p={p} className="absolute inset-0" primeira />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-terra-escura/90 via-terra-escura/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-9">
            <p className="surgir inline-block rounded-full bg-lima px-3 py-1 text-sm font-semibold text-terra-escura" style={d(450)}>
              <Assunto p={p} />
              <time dateTime={p.publishedAt ?? undefined}>{fmtData(p.publishedAt, undefined, locale)}</time>
            </p>
            <h2 className="mt-4 max-w-3xl text-[clamp(1.9rem,4vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.03em] !text-papel text-balance [font-stretch:90%]">
              <span className="mascara">
                <span style={{ ...d(380), viewTransitionName: `titulo-${p.id}` }}>{p.title}</span>
              </span>
            </h2>
            {p.excerpt && (
              <p className="surgir mt-3 hidden max-w-2xl text-lg leading-relaxed text-creme/90 text-pretty sm:block" style={d(520)}>
                {p.excerpt}
              </p>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}

/** Notícia da coluna ao lado do destaque: foto pequena e título curto, todas iguais. */
function Lateral({ p, atraso }: { p: Post; atraso: number }) {
  const { to, locale } = useT();
  return (
    <article className="surgir group" style={d(atraso)}>
      <Link to={to(`/materias/${p.slug}`)} viewTransition className="grid grid-cols-[6.5rem_1fr] items-center gap-4 transition-transform duration-200 active:scale-[0.99] sm:grid-cols-[8rem_1fr]">
        <div className="aspect-[4/3] overflow-hidden rounded-xl">
          <Capa p={p} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[0.8rem] font-medium text-mar-escuro">
            <Assunto p={p} />
            <time dateTime={p.publishedAt ?? undefined}>{fmtData(p.publishedAt, curta, locale)}</time>
          </p>
          <h3 className="mt-1 text-[1.02rem] font-bold leading-snug tracking-[-0.01em] line-clamp-3">
            <span className="grifo" style={{ viewTransitionName: `titulo-${p.id}` }}>
              {p.title}
            </span>
          </h3>
        </div>
      </Link>
    </article>
  );
}

function Cartao({ p }: { p: Post }) {
  const { to, locale } = useT();
  return (
    <article className="group">
      <Link to={to(`/materias/${p.slug}`)} viewTransition className="block transition-transform duration-200 active:scale-[0.99]">
        <div className="aspect-[16/10] overflow-hidden rounded-2xl">
          <Capa p={p} />
        </div>
        <p className="mt-4 text-sm font-medium text-mar-escuro">
          <Assunto p={p} />
          <time dateTime={p.publishedAt ?? undefined}>{fmtData(p.publishedAt, curta, locale)}</time>
        </p>
        <h3 className="mt-1.5 text-xl font-bold leading-snug tracking-[-0.015em] text-balance">
          <span className="grifo" style={{ viewTransitionName: `titulo-${p.id}` }}>
            {p.title}
          </span>
        </h3>
        {p.excerpt && <p className="mt-2 text-terra line-clamp-3 text-pretty">{p.excerpt}</p>}
      </Link>
    </article>
  );
}

/** Página inicial: a da extensão, se houver; senão as matérias. */
export default function Home({ loaderData }: { loaderData: Dados | { proprio: unknown } }) {
  if (EXT.Inicio) return <EXT.Inicio dados={"proprio" in loaderData ? loaderData.proprio : undefined} />;
  return <Materias loaderData={loaderData as Dados} />;
}

function Materias({ loaderData }: { loaderData: Dados }) {
  const { site } = useSite();
  const { t, to, locale, q } = useT();
  const [lista, setLista] = useState<Lista>(loaderData);
  // Ao trocar de idioma o loader traz outra lista; recomeça dela.
  const [origem, setOrigem] = useState(loaderData);
  if (origem !== loaderData) {
    setOrigem(loaderData);
    setLista(loaderData);
  }
  const [carregando, setCarregando] = useState(false);
  const posts = lista.posts;
  const [destaque] = posts;
  const laterais = posts.slice(1, 6);
  // Duas colunas: mostra sempre um número par para não sobrar um buraco (a que sobra aparece em "Carregar mais" e em Notícias).
  const resto = posts.slice(6);
  const recentes = resto.length > 1 ? resto.slice(0, resto.length - (resto.length % 2)) : resto;

  async function mais() {
    setCarregando(true);
    try {
      const r = await api<Lista>(`/posts?limit=${PAGINA}&offset=${posts.length}${q ? `&${q}` : ""}`);
      setLista({ posts: [...posts, ...r.posts], more: r.more });
    } finally {
      setCarregando(false);
    }
  }

  if (!destaque)
    return (
      <div className="container-site grid min-h-[50dvh] items-center gap-10 py-16 md:grid-cols-[auto_1fr]">
        <Mascote size={180} pose="acena" />
        <div>
          <h1 className="text-4xl font-bold tracking-[-0.03em]">{site.name}</h1>
          <p className="mt-3 max-w-lg text-lg">{site.intro}</p>
          <p className="mt-6 text-terra/80">{t.emBreve}</p>
        </div>
      </div>
    );

  return (
    <>
      <h1 className="sr-only">{t.noticiasDe(site.name)}</h1>
      {posts.length > 2 && <Letreiro posts={posts.slice(0, 8)} />}

      <section aria-label={t.destaques} className="container-site grid gap-x-10 gap-y-8 pt-8 lg:grid-cols-12">
        <Destaque p={destaque} />
        <div className="grid content-between gap-5 lg:col-span-5">
        {laterais.map((p, i) => (
          <Lateral key={p.id} p={p} atraso={160 + i * 60} />
        ))}
        </div>
      </section>

      <div className="container-site mt-20 grid gap-x-12 gap-y-16 lg:grid-cols-12">
        <section aria-labelledby="recentes" className="lg:col-span-8">
          <h2 id="recentes" className="titulo-secao">
            {t.maisRecentes}
          </h2>
          {recentes.length > 0 ? (
            <Reveal className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2">
              {recentes.map((p) => (
                <Cartao key={p.id} p={p} />
              ))}
            </Reveal>
          ) : (
            <p className="mt-6 text-terra/80">{t.proximas}</p>
          )}
          {lista.more && (
            <button className="btn btn-ghost mt-12" onClick={mais} disabled={carregando} aria-busy={carregando}>
              {carregando ? t.carregando : t.maisMaterias}
            </button>
          )}
        </section>

        <aside className="grid content-start gap-10 lg:sticky lg:top-32 lg:col-span-4 lg:self-start">
          {loaderData.lidas.length > 0 && (
            <section aria-labelledby="lidas">
              <h2 id="lidas" className="titulo-secao">
                {t.maisLidas}
              </h2>
              <Reveal as="ol" className="mt-6 grid gap-1">
                {loaderData.lidas.map((p, i) => (
                  <li key={p.id}>
                    <Link to={to(`/materias/${p.slug}`)} viewTransition className="group grid grid-cols-[3rem_1fr] items-baseline gap-2 border-b border-linha py-3.5">
                      <span aria-hidden className="text-4xl font-bold leading-none text-transparent [-webkit-text-stroke:1.5px_var(--color-mar)] [font-stretch:80%]">
                        {i + 1}
                      </span>
                      <span className="font-semibold leading-snug text-terra-escura">
                        <span className="grifo">{p.title}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </Reveal>
            </section>
          )}

          <section aria-label={t.sobreAutor} className="relative overflow-hidden rounded-[1.75rem] bg-creme p-7">
            <div aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-lima-clara/60" />
            <div className="relative">
              <Logo name={site.name} grande />
            </div>
            <p className="relative mt-6 font-[family-name:var(--font-texto)] text-[1.1rem] leading-relaxed text-terra-escura text-pretty">{site.intro}</p>
            <Link to={to("/sobre")} viewTransition className="btn relative mt-6">
              {t.conhecaAutor}
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
