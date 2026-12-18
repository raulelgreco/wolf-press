import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Vazio } from "../components/titulo";
import { Botao } from "./produtos";

/** Página de apresentação: o 1º bloco é a capa grande (título da página, frase, imagem, botão); os outros alternam texto e imagem. */
export default function Apresentacao({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const [capa, ...blocos] = itens;
  return (
    <>
      <section className="container-site grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
        <div className="grid content-start gap-5">
          <h1 className="text-[clamp(2.6rem,7vw,5.5rem)] font-bold leading-[0.92] tracking-[-0.035em] text-balance text-terra-escura">{capa?.title || pagina.title}</h1>
          {(capa?.subtitle || pagina.lead) && <p className="max-w-xl text-xl text-terra">{capa?.subtitle || pagina.lead}</p>}
          {capa?.body && <Markdown source={capa.body} className="prosa max-w-xl" />}
          {capa && <Botao it={capa} className="w-fit text-lg" />}
        </div>
        {capa?.image && <img src={mediaUrl(capa.image)} alt="" className="w-full rounded-[2rem] bg-creme object-cover" />}
      </section>
      {!capa && <Vazio>{t.semItens}</Vazio>}
      {blocos.length > 0 && (
        <div className="container-site grid gap-16 pb-20">
          {blocos.map((it, i) => (
            <Reveal as="section" key={it.id} className={`grid items-center gap-8 ${it.image ? "lg:grid-cols-2" : "max-w-3xl"}`}>
              {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className={`w-full rounded-[1.75rem] bg-creme object-cover ${i % 2 ? "" : "lg:order-2"}`} />}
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
