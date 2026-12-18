import { api, mediaUrl, qLang, type Item, tituloSite } from "../api";
import { DICT, isLang, useT } from "../i18n";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { Titulo } from "../components/titulo";
import { useSecao } from "../components/menu";
import { useSite } from "./publico";

export const clientLoader = ({ params }: { params: { lang?: string } }) => api<Item[]>(`/items/atuacao${qLang(params.lang)}`);
export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [
  { title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].atuacao, matches) },
];

/** Cartão de área: ilustração (fundo escuro, traço geométrico), número, título e texto. */
function Area({ a, n }: { a: Item; n: number }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-5 rounded-[1.5rem] bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-linha)] sm:grid-cols-[8.5rem_1fr] sm:gap-6 sm:p-6">
      <div className="aspect-square overflow-hidden rounded-2xl bg-[#16181d]">
        {a.image && <img src={mediaUrl(a.image)} alt="" loading="lazy" className="size-full object-cover" />}
      </div>
      <div>
        <p className="font-[family-name:var(--font-marca)] text-lg font-bold text-mar-escuro">{String(n).padStart(2, "0")}</p>
        <h3 className="mt-0.5 text-xl font-semibold leading-snug tracking-[-0.01em] text-terra-escura text-balance">{a.title}</h3>
        {a.body && <p className="mt-2 font-[family-name:var(--font-texto)] text-[0.98rem] leading-relaxed text-terra text-pretty">{a.body}</p>}
      </div>
    </li>
  );
}

/** Onde trabalha: logo da instituição sobre fundo claro e a função. */
function Trabalho({ a }: { a: Item }) {
  const conteudo = (
    <>
      <span className="grid h-24 place-items-center rounded-2xl bg-white p-4 shadow-[inset_0_0_0_1px_var(--color-linha)]">
        {a.image && <img src={mediaUrl(a.image)} alt={`Logo ${a.title}`} loading="lazy" className="max-h-16 w-auto max-w-full object-contain" />}
      </span>
      <span className="mt-4 block font-semibold text-terra-escura">{a.title}</span>
      <span className="mt-0.5 block text-sm text-terra/80">{a.subtitle}</span>
    </>
  );
  return (
    <li>
      {a.url ? (
        <a href={a.url} target="_blank" rel="noopener noreferrer" className="group block rounded-[1.5rem] bg-creme/70 p-4 transition-transform duration-200 hover:bg-creme active:scale-[0.98]">
          {conteudo}
        </a>
      ) : (
        <div className="rounded-[1.5rem] bg-creme/70 p-4">{conteudo}</div>
      )}
    </li>
  );
}

export default function Atuacao({ loaderData }: { loaderData: Item[] }) {
  const { t } = useT();
  const sec = useSecao("atuacao");
  const { atuacao } = useSite();
  const areas = loaderData.filter((i) => i.tipo === "area");
  const trabalho = loaderData.filter((i) => i.tipo === "trabalho");
  return (
    <>
      <Titulo texto={sec.texto(atuacao?.lead || t.atuacaoTexto)}>{sec.nome(atuacao?.title || t.atuacao)}</Titulo>
      <div className="container-site grid gap-20 pb-16">
        {atuacao?.body && (
          <Reveal>
            <Markdown source={atuacao.body} className="prosa prosa-sobre text-[1.2rem]" />
          </Reveal>
        )}
        {areas.length > 0 && (
          <section aria-labelledby="areas">
            <h2 id="areas" className="titulo-secao">
              {t.areasAtuacao}
            </h2>
            <Reveal as="ol" className="mt-8 grid gap-5 lg:grid-cols-2">
              {areas.map((a, i) => (
                <Area key={a.id} a={a} n={i + 1} />
              ))}
            </Reveal>
          </section>
        )}
        {atuacao?.fim && (
          <section aria-labelledby="perspectiva" className="rounded-[2rem] bg-terra-escura p-8 text-creme sm:p-12">
            <h2 id="perspectiva" className="font-[family-name:var(--font-marca)] text-3xl font-bold text-lima sm:text-4xl">
              {t.perspectiva}
            </h2>
            <Markdown source={atuacao.fim} className="prosa prosa-sobre prosa-escura mt-6 text-[1.15rem]" />
          </section>
        )}
        {trabalho.length > 0 && (
          <section aria-labelledby="onde-trabalho">
            <h2 id="onde-trabalho" className="titulo-secao">
              {t.ondeTrabalho}
            </h2>
            <Reveal as="ul" className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {trabalho.map((a) => (
                <Trabalho key={a.id} a={a} />
              ))}
            </Reveal>
          </section>
        )}
      </div>
    </>
  );
}
