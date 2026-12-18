import { mediaUrl, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";

/** Cardápio por seção: nome, descrição e preço alinhado à direita, com foto pequena opcional. */
export default function Cardapio({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const secoes = new Map<string, Item[]>();
  for (const it of itens) secoes.set(it.extra.categoria ?? "", [...(secoes.get(it.extra.categoria ?? "") ?? []), it]);
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-x-16 gap-y-12 pb-16 lg:grid-cols-2">
          {[...secoes].map(([secao, lista]) => (
            <section key={secao} className="grid content-start gap-4">
              {secao && <h2 className="border-b-2 border-lima pb-2 text-2xl font-bold text-terra-escura">{secao}</h2>}
              <ul className="grid gap-5">
                {lista.map((it) => (
                  <li key={it.id} className="flex gap-4">
                    {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className="size-16 shrink-0 rounded-[0.9rem] bg-creme object-cover" />}
                    <div className="grid flex-1 gap-1">
                      <div className="flex items-baseline gap-3">
                        <h3 className="font-semibold text-terra-escura">{it.title}</h3>
                        <span aria-hidden className="flex-1 translate-y-[-0.25rem] border-b border-dotted border-terra/40" />
                        {it.extra.preco && <span className="font-bold whitespace-nowrap text-mar-escuro">{it.extra.preco}</span>}
                      </div>
                      {it.subtitle && <p className="text-sm text-terra/85">{it.subtitle}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
