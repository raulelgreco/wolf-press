import { fmtDia, mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Linha do tempo vertical: marcos na ordem do painel, com ano, texto e foto. */
export default function LinhaDoTempo({ pagina, itens }: PropsModelo) {
  const { t, locale } = useT();
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site pb-16">
        <Reveal as="ol" className="ml-2 grid max-w-3xl gap-10 border-l-2 border-terra/25 pl-8">
          {itens.map((it) => (
            <li key={it.id} className="relative grid gap-3">
              <span aria-hidden className="absolute -left-[calc(2rem+0.5rem+1px)] top-0.5 size-4 rounded-full border-[3px] border-papel bg-lima" />
              {it.date && <span className="text-sm font-bold uppercase tracking-[0.1em] text-mar-escuro">{fmtDia(it.date, locale)}</span>}
              <h2 className="text-2xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
              {it.body && <Markdown source={it.body} className="prosa" />}
              {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className="mt-2 w-full max-w-xl rounded-[1.25rem] bg-creme object-cover" />}
            </li>
          ))}
        </Reveal>
        </div>
      )}
    </>
  );
}
