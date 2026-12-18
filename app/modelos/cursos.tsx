import { Link } from "react-router";
import { enderecoItem, fmtPeriodo, mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { Botao } from "./produtos";

/** Cursos em grade ou lista: início, modalidade, preço e inscrição; cada um tem página própria. */
export default function Cursos({ pagina, itens }: PropsModelo) {
  const { t, to, locale } = useT();
  const lista = pagina.modelo === "lista";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${lista ? "grid gap-4" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {itens.map((it) => (
            <li key={it.id} className={`overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] ${lista ? "grid sm:grid-cols-[14rem_1fr]" : "grid content-start"}`}>
              <Link to={to(enderecoItem(pagina, it))} viewTransition tabIndex={-1} aria-hidden className="block bg-creme">
                {it.image ? <img src={mediaUrl(it.image)} alt="" loading="lazy" className={`size-full object-cover ${lista ? "aspect-[4/3]" : "aspect-[16/10]"}`} /> : <span className="block aspect-[16/10]" />}
              </Link>
              <div className="grid content-start gap-2 p-5">
                {it.extra.categoria && <span className="text-xs font-semibold uppercase tracking-[0.12em] text-mar-escuro">{it.extra.categoria}</span>}
                <Link to={to(enderecoItem(pagina, it))} viewTransition className="text-xl font-semibold leading-tight text-terra-escura hover:underline">
                  {it.title}
                </Link>
                {it.subtitle && <p className="text-sm text-terra/85">{it.subtitle}</p>}
                {(it.date || it.place) && <p className="text-sm font-semibold text-mar-escuro">{[it.date ? fmtPeriodo(it.date, it.extra.fim, locale) : "", it.place].filter(Boolean).join(" · ")}</p>}
                {it.extra.preco && <p className="text-lg font-bold text-terra-escura">{it.extra.preco}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <Botao it={it} />
                  <Link to={to(enderecoItem(pagina, it))} viewTransition className="btn btn-ghost">
                    {t.verDetalhes}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </Reveal>
      )}
    </>
  );
}
