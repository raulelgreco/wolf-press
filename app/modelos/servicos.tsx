import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { Botao } from "./produtos";

/** Serviços em cartões (grade) ou lista (imagem ao lado), com preço opcional e botão. */
export default function Servicos({ pagina, itens }: PropsModelo) {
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
            <li key={it.id} className={`overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] ${lista ? "grid sm:grid-cols-[16rem_1fr]" : "grid content-start"}`}>
              {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className={`w-full bg-creme object-cover ${lista ? "aspect-[4/3] sm:aspect-auto sm:h-full" : "aspect-[16/10]"}`} />}
              <div className="grid content-start gap-2 p-6">
                <h2 className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
                {it.subtitle && <p className="text-terra/85">{it.subtitle}</p>}
                {it.body && <Markdown source={it.body} className="prosa text-[0.95rem]" />}
                {it.extra.preco && <p className="text-lg font-bold text-mar-escuro">{it.extra.preco}</p>}
                <Botao it={it} className="mt-2 w-fit" />
              </div>
            </li>
          ))}
        </Reveal>
      )}
    </>
  );
}
