import { fmtDia, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { embedDoVideo } from "../tipos";

/** Vídeos do YouTube (sem rastreio) ou Vimeo, em grade ou lista; o player só carrega quando chega perto da tela. */
export default function Videos({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const lista = pagina.modelo === "lista";
  const comVideo = itens.filter((it) => embedDoVideo(it.extra.video ?? ""));
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {comVideo.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${lista ? "grid gap-12 [&>li]:max-w-4xl" : "grid gap-8 sm:grid-cols-2"}`}>
          {comVideo.map((it) => (
            <Video key={it.id} it={it} />
          ))}
        </Reveal>
      )}
    </>
  );
}

function Video({ it }: { it: Item }) {
  const { locale } = useT();
  return (
    <li className="grid content-start gap-3">
      <div className="overflow-hidden rounded-[1.5rem] bg-terra-escura">
        <iframe
          src={embedDoVideo(it.extra.video ?? "")}
          title={it.title}
          loading="lazy"
          allow="fullscreen; picture-in-picture; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video w-full"
        />
      </div>
      {(it.extra.categoria || it.date) && <span className="text-xs font-semibold uppercase tracking-[0.12em] text-mar-escuro">{[it.extra.categoria, it.date && fmtDia(it.date, locale)].filter(Boolean).join(" · ")}</span>}
      <h2 className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
      {it.subtitle && <p className="text-terra/85">{it.subtitle}</p>}
      {it.body && <Markdown source={it.body} className="prosa text-[0.95rem]" />}
    </li>
  );
}
