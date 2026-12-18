import { Link } from "react-router";
import { enderecoItem, fmtDia, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { Botao } from "./produtos";

/** Vagas em lista: área, título, regime e local, prazo e botão; cada vaga tem página própria. */
export default function Vagas({ pagina, itens }: PropsModelo) {
  const { t, to, locale } = useT();
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className="container-site grid gap-4 pb-16">
          {itens.map((it) => (
            <li key={it.id} className="grid gap-3 rounded-[1.5rem] bg-white p-6 shadow-[inset_0_0_0_1px_var(--color-linha)] sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="grid gap-1">
                {it.extra.categoria && <span className="text-xs font-semibold uppercase tracking-[0.12em] text-mar-escuro">{it.extra.categoria}</span>}
                <Link to={to(enderecoItem(pagina, it))} viewTransition className="text-xl font-semibold leading-tight text-terra-escura hover:underline">
                  {it.title}
                </Link>
                {(it.subtitle || it.place) && <p className="text-terra/85">{[it.subtitle, it.place].filter(Boolean).join(" · ")}</p>}
                {it.date && <p className="text-sm text-terra/80">{t.inscricoesAte} {fmtDia(it.date, locale)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Botao it={it} />
                <Link to={to(enderecoItem(pagina, it))} viewTransition className="btn btn-ghost">
                  {t.verDetalhes}
                </Link>
              </div>
            </li>
          ))}
        </Reveal>
      )}
    </>
  );
}
