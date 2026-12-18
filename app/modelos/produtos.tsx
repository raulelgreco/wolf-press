import { Link } from "react-router";
import { enderecoItem, fmtPeriodo, mediaUrl, type Item, type Pagina, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { linkDoBotao } from "../tipos";

/** Botão do item (compra, inscrição, WhatsApp); some se o link não for válido. */
export function Botao({ it, className = "" }: { it: Item; className?: string }) {
  const href = linkDoBotao(it.extra.botao?.link ?? "");
  if (!href || !it.extra.botao?.rotulo) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`btn btn-lima ${className}`}>
      {it.extra.botao.rotulo}
    </a>
  );
}

/** Vitrine: produtos em grade (cartões) ou lista, com preço e botão; cada um tem a sua página. */
export default function Produtos({ pagina, itens }: PropsModelo) {
  const { t, to } = useT();
  const lista = pagina.modelo === "lista";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <Reveal as="ul" className={`container-site pb-16 ${lista ? "grid gap-4" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {itens.map((it) => (
            <li key={it.id} className={`overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] ${lista ? "grid sm:grid-cols-[12rem_1fr]" : "grid"}`}>
              <Link to={to(enderecoItem(pagina, it))} viewTransition tabIndex={-1} aria-hidden className="block bg-creme">
                {it.image && <img src={mediaUrl(it.image)} alt="" loading="lazy" className={`size-full object-cover ${lista ? "aspect-square" : "aspect-[4/3]"}`} />}
              </Link>
              <div className="grid content-start gap-2 p-5">
                <Link to={to(enderecoItem(pagina, it))} viewTransition className="text-xl font-semibold leading-tight text-terra-escura hover:underline">
                  {it.title}
                </Link>
                {it.subtitle && <p className="text-sm text-terra/85">{it.subtitle}</p>}
                {it.extra.preco && <p className="text-lg font-bold text-mar-escuro">{it.extra.preco}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <Botao it={it} />
                  <Link to={to(enderecoItem(pagina, it))} viewTransition className="btn btn-ghost">
                    {t.verDetalhes}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </Reveal>
      )}
    </>
  );
}

/** Página própria de um item (produto, evento, curso): fotos, data e local, preço, botão e descrição. */
export function ItemPagina({ pagina, it }: { pagina: Pagina; it: Item }) {
  const { to, locale } = useT();
  const quando = it.date ? fmtPeriodo(it.date, it.extra.fim, locale) : "";
  const fotos = [it.image, ...(it.extra.galeria ?? [])].filter((x): x is string => !!x);
  return (
    <article className="container-site pb-16 pt-8 sm:pt-12">
      <Link to={to(`/${pagina.slug}`)} viewTransition className="link text-sm font-medium text-terra/80">
        ← {pagina.title}
      </Link>
      <div className={`mt-6 grid gap-10 ${fotos.length ? "lg:grid-cols-2" : "max-w-3xl"}`}>
        <div className={fotos.length ? "grid gap-3" : "hidden"}>
          {fotos.map((f, i) => (
            <img key={f} src={mediaUrl(f)} alt={i === 0 ? it.title : ""} className="w-full rounded-[1.5rem] bg-creme object-cover" />
          ))}
        </div>
        <div className="grid content-start gap-4">
          <h1 className="text-[clamp(2.2rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.03em] text-balance">{it.title}</h1>
          {it.subtitle && <p className="text-lg text-terra">{it.subtitle}</p>}
          {(quando || it.place) && <p className="font-semibold text-mar-escuro">{[quando, it.place].filter(Boolean).join(" · ")}</p>}
          {it.extra.preco && <p className="text-2xl font-bold text-mar-escuro">{it.extra.preco}</p>}
          <Botao it={it} className="w-fit" />
          {it.body && <Markdown source={it.body} className="prosa mt-4" />}
        </div>
      </div>
    </article>
  );
}
