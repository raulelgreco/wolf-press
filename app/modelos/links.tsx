import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";

/** Página de links: botões grandes empilhados, como nas bios de redes sociais. */
export default function Links({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const comLink = itens.filter((it) => it.url);
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {comLink.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site pb-16">
          <ul className="grid max-w-xl gap-3">
            {comLink.map((it) => (
              <li key={it.id}>
                <a href={it.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-full bg-white p-2 pr-6 shadow-[inset_0_0_0_1px_var(--color-linha)] transition-transform duration-150 active:scale-[0.985] [@media(hover:hover)]:hover:bg-creme">
                  {it.image ? <img src={mediaUrl(it.image)} alt="" className="size-12 rounded-full bg-creme object-cover" /> : <span aria-hidden className="grid size-12 place-items-center rounded-full bg-lima text-xl text-terra-escura">↗</span>}
                  <span className="grid">
                    <span className="font-semibold text-terra-escura">{it.title}</span>
                    {it.subtitle && <span className="text-sm text-terra/85">{it.subtitle}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
