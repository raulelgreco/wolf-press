import { mediaUrl, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";

/** Logotipos de clientes e parceiros, por grupo: grade de caixas ou faixa corrida. */
export default function Clientes({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const faixa = pagina.modelo === "faixa";
  const grupos = new Map<string, Item[]>();
  for (const it of itens) grupos.set(it.extra.categoria ?? "", [...(grupos.get(it.extra.categoria ?? "") ?? []), it]);
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-12 pb-16">
          {[...grupos].map(([grupo, lista]) => (
            <section key={grupo} className="grid gap-5">
              {grupo && <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">{grupo}</h2>}
              <ul className={faixa ? "flex flex-wrap items-center justify-center gap-x-12 gap-y-8" : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"}>
                {lista.map((it) => (
                  <li key={it.id} className={faixa ? "" : "grid"}>
                    <Logo it={it} faixa={faixa} />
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

function Logo({ it, faixa }: { it: Item; faixa: boolean }) {
  const { t } = useT();
  const caixa = faixa ? "grid h-16 w-36 place-items-center" : "grid aspect-[3/2] place-items-center rounded-[1.25rem] bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-linha)]";
  const conteudo = it.image ? (
    <img src={mediaUrl(it.image)} alt={it.title} loading="lazy" className="max-h-full max-w-full object-contain opacity-80 grayscale transition duration-200 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:grayscale-0" />
  ) : (
    <span className="text-center font-semibold text-terra-escura">{it.title}</span>
  );
  return it.url ? (
    <a href={it.url} target="_blank" rel="noopener noreferrer" className={`group ${caixa}`} aria-label={it.image ? `${t.siteDe} ${it.title}` : undefined}>
      {conteudo}
    </a>
  ) : (
    <span className={caixa}>{conteudo}</span>
  );
}
