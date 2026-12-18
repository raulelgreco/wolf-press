import { Link } from "react-router";
import { enderecoItem, fmtPeriodo, mediaUrl, type Item, type Pagina, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo, Vazio } from "../components/titulo";
import { separarEventos } from "../tipos";
import { Botao } from "./produtos";

/** Agenda: próximos eventos (lista com o dia em destaque, ou grade com foto) e, abaixo, os já realizados. */
export default function Eventos({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const { proximos, realizados } = separarEventos(itens, new Date().toLocaleDateString("sv"));
  const grade = pagina.modelo === "grade";
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-12 pb-16">
          <section className="grid gap-5" aria-labelledby="ev-proximos">
            <h2 id="ev-proximos" className="text-2xl font-bold text-terra-escura">{t.proximosEventos}</h2>
            {proximos.length === 0 ? (
              <p className="text-terra/85">{t.semProximos}</p>
            ) : (
              <Reveal as="ul" className={grade ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-4"}>
                {proximos.map((it) => (grade ? <Cartao key={it.id} pagina={pagina} it={it} /> : <Linha key={it.id} pagina={pagina} it={it} />))}
              </Reveal>
            )}
          </section>
          {realizados.length > 0 && (
            <section className="grid gap-4" aria-labelledby="ev-realizados">
              <h2 id="ev-realizados" className="text-2xl font-bold text-terra-escura">{t.eventosRealizados}</h2>
              <ul className="grid gap-1">
                {realizados.map((it) => (
                  <Realizado key={it.id} pagina={pagina} it={it} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}

/** Dia e mês curtos para o selo da lista ("14" / "mar."); vazio se a data não for de calendário. */
function selo(date: string, locale: string) {
  const d = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(d.getTime())) return null;
  return { dia: d.toLocaleDateString(locale, { day: "2-digit", timeZone: "UTC" }), mes: d.toLocaleDateString(locale, { month: "short", timeZone: "UTC" }) };
}

function Linha({ pagina, it }: { pagina: Pagina; it: Item }) {
  const { to, locale } = useT();
  const s = selo(it.date, locale);
  return (
    <li className="grid gap-4 rounded-[1.5rem] bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-linha)] sm:grid-cols-[5rem_1fr_auto] sm:items-center">
      <span className="grid size-20 place-content-center rounded-[1.1rem] bg-creme text-center text-terra-escura" aria-hidden={!!s}>
        {s ? (
          <>
            <span className="text-3xl font-bold leading-none">{s.dia}</span>
            <span className="text-sm font-semibold uppercase">{s.mes}</span>
          </>
        ) : (
          <span className="text-2xl">·</span>
        )}
      </span>
      <div className="grid gap-1">
        <Link to={to(enderecoItem(pagina, it))} viewTransition className="text-xl font-semibold leading-tight text-terra-escura hover:underline">
          {it.title}
        </Link>
        <p className="text-sm font-semibold text-mar-escuro">{[it.date ? fmtPeriodo(it.date, it.extra.fim, locale) : "", it.place].filter(Boolean).join(" · ")}</p>
        {it.subtitle && <p className="text-terra/85">{it.subtitle}</p>}
      </div>
      <Botao it={it} className="w-fit" />
    </li>
  );
}

function Cartao({ pagina, it }: { pagina: Pagina; it: Item }) {
  const { to, locale } = useT();
  return (
    <li className="grid content-start overflow-hidden rounded-[1.75rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)]">
      <Link to={to(enderecoItem(pagina, it))} viewTransition tabIndex={-1} aria-hidden className="block bg-creme">
        {it.image ? <img src={mediaUrl(it.image)} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" /> : <span className="block aspect-[16/10]" />}
      </Link>
      <div className="grid content-start gap-2 p-5">
        <p className="text-sm font-semibold text-mar-escuro">{[it.date ? fmtPeriodo(it.date, it.extra.fim, locale) : "", it.place].filter(Boolean).join(" · ")}</p>
        <Link to={to(enderecoItem(pagina, it))} viewTransition className="text-xl font-semibold leading-tight text-terra-escura hover:underline">
          {it.title}
        </Link>
        {it.subtitle && <p className="text-sm text-terra/85">{it.subtitle}</p>}
        <Botao it={it} className="mt-2 w-fit" />
      </div>
    </li>
  );
}

function Realizado({ pagina, it }: { pagina: Pagina; it: Item }) {
  const { to, locale } = useT();
  return (
    <li className="grid gap-1 border-b border-linha py-3 sm:grid-cols-[14rem_1fr] sm:gap-6">
      <span className="text-sm text-mar-escuro">{fmtPeriodo(it.date, it.extra.fim, locale)}</span>
      <Link to={to(enderecoItem(pagina, it))} viewTransition className="font-semibold text-terra-escura hover:underline">
        {it.title}
        {it.place && <span className="font-normal text-terra/80">, {it.place}</span>}
      </Link>
    </li>
  );
}
