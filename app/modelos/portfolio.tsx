import { Link } from "react-router";
import { enderecoItem, mediaUrl, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";

/** Portfólio em grade (cartões do mesmo tamanho) ou mosaico (fotos na altura natural, em colunas). */
export default function Portfolio({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const mosaico = pagina.modelo === "mosaico";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${mosaico ? "columns-1 gap-6 sm:columns-2 lg:columns-3" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {itens.map((it) => (
            <Cartao key={it.id} it={it} para={enderecoItem(pagina, it)} mosaico={mosaico} />
          ))}
        </Reveal>
      )}
    </>
  );
}

function Cartao({ it, para, mosaico }: { it: Item; para: string; mosaico: boolean }) {
  const { to } = useT();
  return (
    <li className={mosaico ? "mb-6 break-inside-avoid" : ""}>
      <Link to={to(para)} viewTransition className="group block overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] transition-transform duration-200 active:scale-[0.985]">
        {it.image ? (
          <img
            src={mediaUrl(it.image)}
            alt=""
            loading="lazy"
            className={`w-full bg-creme object-cover transition-transform duration-700 ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.03] ${mosaico ? "h-auto" : "aspect-[4/3]"}`}
            style={{ viewTransitionName: `capa-projeto-${it.id}` }}
          />
        ) : (
          <span className={`block bg-creme ${mosaico ? "aspect-[4/3]" : "aspect-[4/3]"}`} />
        )}
        <span className="grid gap-1 p-5">
          {it.extra.categoria && <span className="text-xs font-semibold uppercase tracking-[0.12em] text-mar-escuro">{it.extra.categoria}</span>}
          <span className="text-xl font-semibold leading-tight text-terra-escura">{it.title}</span>
          {it.subtitle && <span className="text-sm text-terra/85">{it.subtitle}</span>}
        </span>
      </Link>
    </li>
  );
}
