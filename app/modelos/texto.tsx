import { mediaUrl, type PropsModelo } from "../api";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo } from "../components/titulo";

/** Texto livre, modelo simples: título, frase de abertura e foto se houver, e o texto. (Era a página Privacidade.) */
export default function Texto({ pagina }: PropsModelo) {
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      <div className="container-site pb-16">
        {pagina.foto && <img src={mediaUrl(pagina.foto)} alt="" className="mb-10 max-h-[32rem] w-full rounded-[1.75rem] object-cover" />}
        <Reveal>
          <Markdown source={pagina.body} className="prosa" />
        </Reveal>
      </div>
    </>
  );
}
