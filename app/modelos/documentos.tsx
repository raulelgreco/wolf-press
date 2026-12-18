import { fmtDia, mediaUrl, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";
import { tamanho } from "./repositorio";

/** Documentos para baixar em tabela, agrupados por ano (do mais novo ao mais antigo). */
export default function Documentos({ pagina, itens, arquivos = {} }: PropsModelo) {
  const { t, locale } = useT();
  const anos = new Map<string, Item[]>();
  for (const it of [...itens].sort((a, b) => b.date.localeCompare(a.date))) {
    const ano = /^\d{4}/.exec(it.date)?.[0] ?? "";
    anos.set(ano, [...(anos.get(ano) ?? []), it]);
  }
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {pagina.body && <Markdown source={pagina.body} className="prosa container-site pb-10" />}
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-10 pb-16">
          {[...anos].map(([ano, lista]) => (
            <section key={ano} className="grid gap-3">
              {ano && <h2 className="text-2xl font-bold text-terra-escura">{ano}</h2>}
              <ul className="grid">
                {lista.map((it) => {
                  const a = it.extra.arquivo ? arquivos[it.extra.arquivo] : undefined;
                  return (
                    <li key={it.id} className="grid gap-2 border-b border-linha py-4 sm:grid-cols-[13rem_1fr_auto] sm:items-center sm:gap-6">
                      <span className="text-sm text-mar-escuro">{it.date && fmtDia(it.date, locale)}</span>
                      <span className="grid gap-0.5">
                        <span className="font-semibold text-terra-escura">{it.title}</span>
                        <span className="text-sm text-terra/85">{[it.extra.categoria, it.subtitle, a && `${a.name.split(".").pop()?.toUpperCase()} · ${tamanho(a.bytes)}`].filter(Boolean).join(" · ")}</span>
                      </span>
                      {a && it.extra.arquivo && (
                        <a href={mediaUrl(it.extra.arquivo)} download={a.name} className="btn btn-lima w-fit">
                          {t.baixar}
                          <span className="sr-only">: {it.title}</span>
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
