import type { PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";
import { letrasDoGlossario } from "../tipos";

/** Glossário em ordem alfabética, com índice das letras que existem. */
export default function Glossario({ pagina, itens }: PropsModelo) {
  const { t, locale } = useT();
  const letras = letrasDoGlossario(itens, locale);
  const ancora = (l: string) => `letra-${l === "#" ? "num" : l.toLowerCase()}`;
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {letras.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-10 pb-16">
          <nav aria-label={t.irParaLetra}>
            <ul className="flex flex-wrap gap-2">
              {letras.map(([l]) => (
                <li key={l}>
                  <a href={`#${ancora(l)}`} className="grid size-10 place-items-center rounded-full bg-white font-bold text-terra-escura shadow-[inset_0_0_0_1px_var(--color-linha)] [@media(hover:hover)]:hover:bg-lima">
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {letras.map(([l, termos]) => (
            <section key={l} id={ancora(l)} className="grid max-w-3xl scroll-mt-28 gap-4">
              <h2 className="text-4xl font-bold text-mar-escuro">{l}</h2>
              <dl className="grid gap-5">
                {termos.map((it) => (
                  <div key={it.id} className="grid gap-1 border-b border-linha pb-5">
                    <dt className="text-lg font-semibold text-terra-escura">{it.title}</dt>
                    <dd>{it.body && <Markdown source={it.body} className="prosa" />}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
