import type { Item, PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";

/** Perguntas frequentes, agrupadas por assunto: abrir e fechar (sanfona) ou tudo aberto. */
export default function Perguntas({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const sanfona = pagina.modelo !== "lista";
  const grupos = new Map<string, Item[]>();
  for (const it of itens) grupos.set(it.extra.categoria ?? "", [...(grupos.get(it.extra.categoria ?? "") ?? []), it]);
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site pb-16">
          <div className="grid max-w-3xl gap-10">
          {[...grupos].map(([assunto, lista]) => (
            <section key={assunto} className="grid gap-3">
              {assunto && <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">{assunto}</h2>}
              {lista.map((it) =>
                sanfona ? (
                  <details key={it.id} className="group rounded-[1.25rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-lg font-semibold text-terra-escura [&::-webkit-details-marker]:hidden">
                      {it.title}
                      <span aria-hidden className="text-2xl leading-none text-mar-escuro transition-transform duration-200 group-open:rotate-45">+</span>
                    </summary>
                    {it.body && <Markdown source={it.body} className="prosa px-5 pb-5" />}
                  </details>
                ) : (
                  <div key={it.id} className="border-b border-linha pb-5">
                    <h3 className="text-lg font-semibold text-terra-escura">{it.title}</h3>
                    {it.body && <Markdown source={it.body} className="prosa mt-2" />}
                  </div>
                ),
              )}
            </section>
          ))}
          </div>
        </div>
      )}
    </>
  );
}
