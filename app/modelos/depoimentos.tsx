import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Depoimentos em grade de cartões ou em lista larga, com foto, nome e cargo. */
export default function Depoimentos({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const lista = pagina.modelo === "lista";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${lista ? "grid gap-6 [&>li]:max-w-3xl" : "columns-1 gap-6 sm:columns-2 lg:columns-3"}`}>
          {itens.map((it) => (
            <li key={it.id} className={lista ? "" : "mb-6 break-inside-avoid"}>
              <figure className="grid gap-5 rounded-[1.75rem] bg-white p-7 shadow-[inset_0_0_0_1px_var(--color-linha)]">
                <span aria-hidden className="font-serif text-5xl leading-[0.5] text-lima">“</span>
                <blockquote>{it.body ? <Markdown source={it.body} className={`prosa ${lista ? "text-lg" : ""}`} /> : null}</blockquote>
                <figcaption className="flex items-center gap-3">
                  {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className="size-12 rounded-full bg-creme object-cover" />}
                  <span className="grid">
                    <span className="font-semibold text-terra-escura">{it.title}</span>
                    {it.subtitle && <span className="text-sm text-terra/85">{it.subtitle}</span>}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </Reveal>
      )}
    </>
  );
}
