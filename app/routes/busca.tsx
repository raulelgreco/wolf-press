import { Link } from "react-router";
import type { Route } from "./+types/busca";
import { api, fmtData, mediaUrl, qLang, type Post, tituloSite } from "../api";
import { Busca } from "../components/menu";
import { Mascote } from "../components/marca";
import { Reveal } from "../components/reveal";
import { DICT, isLang, useT, langDoCaminho } from "../i18n";

/** Página ou item achado pela busca (fora das matérias). */
type Achado = { title: string; resumo: string; url: string; image?: string | null };

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const params = { lang: langDoCaminho(new URL(request.url).pathname) };
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (!q) return { q, posts: [] as Post[], outros: [] as Achado[] };
  const [r, b] = await Promise.all([
    api<{ posts: Post[] }>(`/posts?limit=30&q=${encodeURIComponent(q)}${qLang(params.lang, "&")}`),
    api<{ paginas: Achado[]; itens: Achado[] }>(`/busca?q=${encodeURIComponent(q)}`),
  ]);
  return { q, posts: r.posts, outros: [...b.paginas, ...b.itens] };
}

export function meta({ location, matches }: Route.MetaArgs): { title: string }[] {
  return [{ title: tituloSite(DICT[langDoCaminho(location.pathname)].busca, matches) }];
}

export default function PaginaBusca({ loaderData: { q, posts, outros } }: Route.ComponentProps) {
  const { t, to, locale } = useT();
  return (
    <div className="container-site pt-12 sm:pt-16">
      <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-none tracking-[-0.04em] [font-stretch:85%]">{t.busca}</h1>
      <Busca className="mt-6 max-w-xl" key={q} />
      {!q ? (
        <p className="mt-10 text-terra">{t.buscaVazia}</p>
      ) : posts.length + outros.length === 0 ? (
        <div className="mt-12 flex flex-wrap items-center gap-8">
          <Mascote size={130} />
          <p className="max-w-md text-lg text-terra">{t.buscaNada(q)}</p>
        </div>
      ) : (
        <>
          <p className="mt-10 font-medium text-mar-escuro" role="status">
            {t.buscaResultados(posts.length + outros.length, q)}
          </p>
          <Reveal as="ul" className="mt-4 max-w-4xl border-t border-linha">
            {posts.map((p) => (
              <li key={p.id} className="border-b border-linha">
                <Link to={to(`/materias/${p.slug}`)} viewTransition className="group grid grid-cols-[6rem_1fr] items-center gap-5 py-5 sm:grid-cols-[9rem_1fr]">
                  <span className="aspect-[4/3] overflow-hidden rounded-xl bg-creme">
                    {p.cover && <img src={mediaUrl(p.cover)} alt="" loading="lazy" className="size-full object-cover" />}
                  </span>
                  <span>
                    <span className="block text-sm text-mar-escuro">{fmtData(p.publishedAt, { day: "numeric", month: "short", year: "numeric" }, locale)}</span>
                    <span className="mt-1 block text-lg font-bold leading-snug text-terra-escura">
                      <span className="grifo">{p.title}</span>
                    </span>
                    {p.excerpt && <span className="mt-1 hidden text-terra line-clamp-2 sm:block">{p.excerpt}</span>}
                  </span>
                </Link>
              </li>
            ))}
            {outros.map((a) => (
              <li key={a.url + a.title} className="border-b border-linha">
                <Link to={to(a.url)} viewTransition className="group grid grid-cols-[6rem_1fr] items-center gap-5 py-5 sm:grid-cols-[9rem_1fr]">
                  <span className="aspect-[4/3] overflow-hidden rounded-xl bg-creme">
                    {a.image && <img src={mediaUrl(a.image)} alt="" loading="lazy" className="size-full object-cover" />}
                  </span>
                  <span>
                    <span className="block text-lg font-bold leading-snug text-terra-escura">
                      <span className="grifo">{a.title}</span>
                    </span>
                    {a.resumo && <span className="mt-1 hidden text-terra line-clamp-2 sm:block">{a.resumo}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </Reveal>
        </>
      )}
    </div>
  );
}
