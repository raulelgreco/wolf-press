import { fmtDia, mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Podcast: episódios com capa, data e o player de áudio do navegador (o MP3 vem da Mídia). */
export default function Podcast({ pagina, itens, arquivos = {} }: PropsModelo) {
  const { t, locale } = useT();
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ol" className="container-site grid gap-6 pb-16 [&>li]:max-w-4xl">
          {itens.map((it) => {
            const a = it.extra.arquivo ? arquivos[it.extra.arquivo] : undefined;
            return (
              <li key={it.id} className="grid gap-4 rounded-[1.75rem] bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-linha)] sm:grid-cols-[8rem_1fr] sm:p-6">
                {it.image ? <img src={mediaUrl(it.image)} alt="" loading="lazy" className="aspect-square w-32 rounded-[1.1rem] bg-creme object-cover" /> : <span aria-hidden className="hidden aspect-square w-32 rounded-[1.1rem] bg-creme sm:block" />}
                <div className="grid content-start gap-2">
                  {it.date && <span className="text-sm font-semibold text-mar-escuro">{fmtDia(it.date, locale)}</span>}
                  <h2 className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
                  {it.subtitle && <p className="text-terra/85">{it.subtitle}</p>}
                  {a?.mime.startsWith("audio/") && <audio controls preload="none" src={mediaUrl(it.extra.arquivo!)} className="mt-1 w-full" aria-label={it.title} />}
                  {it.body && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-sm font-semibold text-terra-escura">{t.notasEpisodio}</summary>
                      <Markdown source={it.body} className="prosa mt-2 text-[0.95rem]" />
                    </details>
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
