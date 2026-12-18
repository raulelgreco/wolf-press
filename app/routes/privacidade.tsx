import { tituloSite } from "../api";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { DICT, isLang } from "../i18n";
import { Titulo } from "../components/titulo";
import { useSite } from "./publico";

export const meta = ({ params, matches }: { params: { lang?: string }; matches: readonly unknown[] }) => [
  { title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].privacidade, matches) },
];

export default function Privacidade() {
  const { privacidade } = useSite();
  return (
    <>
      <Titulo>{privacidade.title}</Titulo>
      <div className="container-site pb-16">
        <Reveal>
          <Markdown source={privacidade.body} className="prosa" />
        </Reveal>
      </div>
    </>
  );
}
