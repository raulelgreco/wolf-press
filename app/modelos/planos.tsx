import type { PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { linhasDoPlano } from "../tipos";
import { Botao } from "./produtos";

/** Planos lado a lado; o marcado como destaque fica escuro, com selo. */
export default function Planos({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className="container-site grid items-stretch gap-6 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((it) => {
            const d = !!it.extra.destaque;
            return (
              <li key={it.id} className={`relative grid content-start gap-3 rounded-[1.75rem] p-7 ${d ? "bg-terra-escura text-papel" : "bg-white shadow-[inset_0_0_0_1px_var(--color-linha)]"}`}>
                {d && <span className="w-fit rounded-full bg-lima px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-terra-escura">{t.maisEscolhido}</span>}
                <h2 className={`text-2xl font-bold leading-tight ${d ? "text-papel" : "text-terra-escura"}`}>{it.title}</h2>
                {it.subtitle && <p className={d ? "text-papel/85" : "text-terra/85"}>{it.subtitle}</p>}
                {it.extra.preco && <p className={`text-3xl font-bold tracking-[-0.02em] ${d ? "text-lima" : "text-mar-escuro"}`}>{it.extra.preco}</p>}
                {it.body && (
                  <ul className="mt-2 grid gap-2">
                    {linhasDoPlano(it.body).map((l, i) => (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden className={d ? "text-lima" : "text-mar-escuro"}>✓</span>
                        <span>{l}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Botao it={it} className="mt-3 w-fit" />
              </li>
            );
          })}
        </Reveal>
      )}
    </>
  );
}
