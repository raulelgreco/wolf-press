import { api, mediaUrl, qLang, type Item, tituloSite } from "../api";
import { DICT, isLang, useT } from "../i18n";
import { Reveal } from "../components/reveal";
import { useSecao } from "../components/menu";
import { Titulo, Vazio } from "../components/titulo";

export const clientLoader = ({ params }: { params: { lang?: string } }) => api<Item[]>(`/items/artigo${qLang(params.lang)}`);
export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [
  { title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].artigos, matches) },
];

/** Ordem das partes da página; item sem tipo conta como artigo. */
const TIPOS = ["artigo", "evento", "livro", "capitulo", "academico"] as const;
type Tipo = (typeof TIPOS)[number];

/** Agrupa por ano (o primeiro ano que aparece no campo "Ano ou data"); sem ano vai para o fim. */
const OUTROS = "~";
function porAno(itens: Item[]) {
  const grupos = new Map<string, Item[]>();
  for (const it of itens) {
    const ano = it.date.match(/\d{4}/)?.[0] ?? OUTROS;
    grupos.set(ano, [...(grupos.get(ano) ?? []), it]);
  }
  return [...grupos].sort(([a], [b]) => (a === OUTROS ? 1 : b === OUTROS ? -1 : b.localeCompare(a)));
}

/** Etiqueta do tipo (ARTIGO, EVENTO, LIVRO…) acima do título. */
function Etiqueta({ a }: { a: Item }) {
  const { t } = useT();
  const tipo = a.tipo || "artigo";
  const chave = tipo === "academico" && /produto/i.test(a.place) ? "produto" : tipo;
  const cor: Record<string, string> = { artigo: "bg-mar-escuro text-papel", evento: "bg-lima text-terra-escura", livro: "bg-terra-escura text-lima", capitulo: "bg-lima-clara text-terra-escura", academico: "bg-creme text-mar-escuro ring-1 ring-mar/30", produto: "bg-creme text-mar-escuro ring-1 ring-mar/30" };
  return <span className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] ${cor[chave]}`}>{t.tagsPub[chave as keyof typeof t.tagsPub]}</span>;
}

function Titulo3({ a }: { a: Item }) {
  return a.url ? (
    <a href={a.url} target="_blank" rel="noopener noreferrer" className="link hover:text-mar-escuro">
      {a.title}
    </a>
  ) : (
    <>{a.title}</>
  );
}

function Linha({ a }: { a: Item }) {
  const mostraData = a.date && !/^\d{4}$/.test(a.date.trim());
  return (
    <li className="border-b border-linha py-6">
      <Etiqueta a={a} />
      <h3 className="text-lg font-semibold leading-snug tracking-[-0.01em] text-balance sm:text-xl">
        <Titulo3 a={a} />
      </h3>
      {a.subtitle && <p className="mt-2 text-terra/80">{a.subtitle}</p>}
      {(a.place || mostraData) && (
        <p className="mt-1 font-[family-name:var(--font-texto)] italic text-terra">
          {a.place}
          {a.place && mostraData && " · "}
          {mostraData && a.date}
        </p>
      )}
      {a.body && <p className="mt-3 max-w-3xl text-[0.95rem] leading-relaxed text-terra/80 line-clamp-4">{a.body}</p>}
    </li>
  );
}

/** Livros: capa ao lado (proporção de livro, nunca esticada). */
function Livro({ a }: { a: Item }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-5 border-b border-linha py-6 sm:grid-cols-[8rem_1fr]">
      <div className="aspect-[2/3] overflow-hidden rounded-lg bg-creme shadow-[0_12px_30px_-18px_rgb(59_51_39/0.6)]">
        {a.image ? (
          <img src={mediaUrl(a.image)} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          // Sem capa: um "livro" na cor da marca, com o λ do site.
          <span aria-hidden className="grid size-full place-items-center bg-terra-escura font-[family-name:var(--font-lambda)] text-4xl font-bold text-lima">
            λ
          </span>
        )}
      </div>
      <div className="self-center">
        <Etiqueta a={a} />
        <h3 className="text-lg font-semibold leading-snug tracking-[-0.01em] text-balance sm:text-xl">
          <Titulo3 a={a} />
        </h3>
        {a.subtitle && <p className="mt-2 text-terra/80">{a.subtitle}</p>}
        <p className="mt-1 font-[family-name:var(--font-texto)] italic text-terra">
          {[a.place, a.date].filter(Boolean).join(" · ")}
        </p>
        {a.body && <p className="mt-3 max-w-3xl text-[0.95rem] leading-relaxed text-terra/80 line-clamp-4">{a.body}</p>}
      </div>
    </li>
  );
}

export default function Publicacoes({ loaderData }: { loaderData: Item[] }) {
  const { t } = useT();
  const sec = useSecao("publicacoes");
  const grupos = TIPOS.map((tipo) => [tipo, loaderData.filter((a) => (a.tipo || "artigo") === tipo)] as [Tipo, Item[]]).filter(([, l]) => l.length);
  return (
    <div className="sem-justificar">
      <Titulo texto={sec.texto(t.artigosTexto)}>{sec.nome(t.artigos)}</Titulo>
      {loaderData.length === 0 ? (
        <Vazio>{t.artigosVazio}</Vazio>
      ) : (
        <div className="container-site pb-16">
          {/* Atalhos para cada parte */}
          <nav aria-label={sec.nome(t.artigos)} className="-mt-4 mb-14 flex flex-wrap gap-2">
            {grupos.map(([tipo, l]) => (
              <a key={tipo} href={`#${tipo}`} className="rounded-full bg-creme px-4 py-2 text-sm font-medium text-terra-escura transition-colors hover:bg-lima-clara">
                {t.tiposPub[tipo]} <span className="text-terra/60">{l.length}</span>
              </a>
            ))}
          </nav>
          <div className="grid gap-24">
            {grupos.map(([tipo, itens]) => (
              <section key={tipo} id={tipo} aria-labelledby={`t-${tipo}`} className="scroll-mt-32">
                <h2 id={`t-${tipo}`} className="titulo-secao">
                  {t.tiposPub[tipo]}
                </h2>
                <div className="mt-8 grid gap-12">
                  {porAno(itens).map(([chave, doAno]) => {
                    const ano = chave === OUTROS ? t.outros : chave;
                    return (
                      <div key={chave} className="grid gap-4 md:grid-cols-[9rem_1fr] md:gap-10">
                        <p className="text-5xl font-bold tracking-[-0.04em] text-transparent [-webkit-text-stroke:1.5px_var(--color-mar)] [font-stretch:80%] md:sticky md:top-32 md:self-start">
                          {ano}
                        </p>
                        <Reveal as="ul" className="border-t border-linha">
                          {doAno.map((a) => (tipo === "livro" ? <Livro key={a.id} a={a} /> : <Linha key={a.id} a={a} />))}
                        </Reveal>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
