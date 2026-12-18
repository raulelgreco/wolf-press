import { tituloSite } from "../api";
import { Link } from "react-router";
import { Mascote } from "../components/marca";
import { DICT, langDoCaminho, useT } from "../i18n";

export const meta = ({ location, matches }: { location: { pathname: string }; matches: readonly unknown[] }) => [{ title: tituloSite(DICT[langDoCaminho(location.pathname)].naoEncontrada, matches) }];

export default function NaoEncontrado() {
  const { t, to } = useT();
  return (
    <div className="container-site grid min-h-[60dvh] items-center gap-10 py-16 md:grid-cols-[auto_1fr]">
      <Mascote size={200} />
      <div>
        <p className="text-[clamp(5rem,16vw,10rem)] font-bold leading-none tracking-[-0.05em] text-lima [font-stretch:80%]">404</p>
        <p className="mt-4 max-w-md text-xl text-terra">{t.naoEncontrada}</p>
        <Link to={to("/")} viewTransition className="btn mt-8">
          {t.voltarInicio}
        </Link>
      </div>
    </div>
  );
}
