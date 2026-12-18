import { mediaUrl, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Equipe em grade (cartões com foto) ou lista (foto ao lado do texto). */
export default function Equipe({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const lista = pagina.modelo === "lista";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${lista ? "grid gap-6" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {itens.map((it) => (
            <Pessoa key={it.id} it={it} lista={lista} />
          ))}
        </Reveal>
      )}
    </>
  );
}

function Pessoa({ it, lista }: { it: Item; lista: boolean }) {
  const { t } = useT();
  return (
    <li className={`overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] ${lista ? "grid sm:grid-cols-[13rem_1fr]" : "grid content-start"}`}>
      {it.image ? <img src={mediaUrl(it.image)} alt="" loading="lazy" className="aspect-square w-full bg-creme object-cover" /> : <span className="block aspect-square bg-creme" />}
      <div className="grid content-start gap-1 p-5">
        {it.extra.categoria && <span className="text-xs font-semibold uppercase tracking-[0.12em] text-mar-escuro">{it.extra.categoria}</span>}
        <h2 className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
        {it.subtitle && <p className="text-sm text-terra/85">{it.subtitle}</p>}
        {it.body && <Markdown source={it.body} className="prosa mt-2 text-[0.95rem]" />}
        {it.url && (
          <a href={it.url} target="_blank" rel="noopener noreferrer" className="link mt-2 w-fit text-sm font-semibold">
            {t.verPerfil}
            <span className="sr-only">: {it.title}</span>
          </a>
        )}
      </div>
    </li>
  );
}
