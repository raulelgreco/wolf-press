import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { Botao } from "./produtos";

/** Página institucional em blocos: texto e imagem alternando de lado, ou cartões. */
export default function Institucional({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const cartoes = pagina.modelo === "cartoes";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : cartoes ? (
        <Reveal as="ul" className="container-site grid gap-6 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((it) => (
            <li key={it.id} className="grid content-start gap-3 rounded-[1.75rem] bg-white p-7 shadow-[inset_0_0_0_1px_var(--color-linha)]">
              {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className="aspect-[16/10] w-full rounded-[1.1rem] bg-creme object-cover" />}
              <h2 className="text-2xl font-semibold leading-tight text-terra-escura">{it.title}</h2>
              {it.subtitle && <p className="font-semibold text-mar-escuro">{it.subtitle}</p>}
              {it.body && <Markdown source={it.body} className="prosa" />}
              <Botao it={it} className="mt-2 w-fit" />
            </li>
          ))}
        </Reveal>
      ) : (
        <div className="container-site grid gap-16 pb-16">
          {itens.map((it, i) => (
            <Reveal as="section" key={it.id} className={`grid items-center gap-8 ${it.image ? "lg:grid-cols-2" : "max-w-3xl"}`}>
              {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className={`w-full rounded-[1.75rem] bg-creme object-cover ${i % 2 ? "lg:order-2" : ""}`} />}
              <div className="grid content-start gap-3">
                <h2 className="text-[clamp(1.8rem,3.5vw,2.6rem)] font-bold leading-[1.05] tracking-[-0.02em] text-terra-escura">{it.title}</h2>
                {it.subtitle && <p className="text-lg font-semibold text-mar-escuro">{it.subtitle}</p>}
                {it.body && <Markdown source={it.body} className="prosa" />}
                <Botao it={it} className="mt-2 w-fit" />
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
}
