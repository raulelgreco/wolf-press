import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Unidades em cartões: foto, endereço, telefone (clicável), horário e link do mapa. */
export default function Unidades({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className="container-site grid gap-6 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((it) => {
            const tel = it.subtitle.replace(/[^\d+]/g, "");
            return (
              <li key={it.id} className="grid content-start overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)]">
                {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className="aspect-[16/10] w-full bg-creme object-cover" />}
                <div className="grid content-start gap-2 p-6">
                  <h2 className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
                  {it.place && <address className="not-italic text-terra">{it.place}</address>}
                  {it.subtitle && (tel.length >= 8 ? <a href={`tel:${tel}`} className="link w-fit font-semibold">{it.subtitle}</a> : <p>{it.subtitle}</p>)}
                  {it.body && <Markdown source={it.body} className="prosa text-[0.95rem]" />}
                  {it.url && (
                    <a href={it.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-2 w-fit">
                      {t.verNoMapa}
                      <span className="sr-only">: {it.title}</span>
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </Reveal>
      )}
    </>
  );
}
