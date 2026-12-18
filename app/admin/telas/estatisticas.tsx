import { useEffect, useState } from "react";
import { api, type Post } from "../../api";
import { Cabeca, Numero } from "../ui";
import { useT } from "../idioma";
import { LOCALE, type Idioma } from "../textos";

// ---------- estatísticas (visitas, curtidas e compartilhamentos reais) ----------
export type Linha = { nome: string; visitas?: number; paginas: number };
export type Stats = {
  dias: number;
  porDia: { dia: string; visitas: number; paginas: number }[];
  paginas: Linha[];
  origens: Linha[];
  paises: Linha[];
  aparelhos: Linha[];
  materias: { slug: string; title: string; views: number; curtidas: number; compartilhamentos: number }[];
};
export const nomePais = (c: string, idioma: Idioma, desconhecido: string) => {
  try {
    return (c !== "??" && typeof Intl.DisplayNames === "function" && new Intl.DisplayNames([LOCALE[idioma]], { type: "region" }).of(c)) || desconhecido;
  } catch {
    return c;
  }
};

/** Lista com barra proporcional ao maior valor (mesmo desenho de "Mais lidas"). */
export function Barras({ titulo, linhas, valor, rotulo }: { titulo: string; linhas: Linha[]; valor: (l: Linha) => number; rotulo?: (l: Linha) => string }) {
  const { t, numero } = useT();
  const max = Math.max(1, ...linhas.map(valor));
  return (
    <section className="cartao-painel">
      <h2 className="mb-4 font-semibold text-terra-escura">{titulo}</h2>
      {linhas.length === 0 ? (
        <p className="text-sm text-terra/80">{t.semDados}</p>
      ) : (
        <ol className="grid gap-3 text-sm">
          {linhas.map((l) => (
            <li key={l.nome} className="grid grid-cols-[minmax(0,1fr)_3.75rem] items-start gap-x-3">
              <span className="min-w-0">
                <span className="block truncate font-medium" title={l.nome}>
                  {rotulo ? rotulo(l) : l.nome}
                </span>
                <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-creme">
                  <span className="block h-full rounded-full bg-mar" style={{ width: `${Math.max(3, Math.round((valor(l) / max) * 100))}%` }} />
                </span>
              </span>
              <span className="justify-self-end rounded-full bg-creme px-2 py-0.5 text-xs font-semibold text-terra-escura tabular-nums">{numero(valor(l))}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function Estatisticas() {
  const { t, idioma, numero, data } = useT();
  const [dias, setDias] = useState(30);
  const [r, setR] = useState<Stats | null>(null);
  const [titulos, setTitulos] = useState<Record<string, string>>({});
  useEffect(() => void api<Stats>(`/admin/estatisticas?dias=${dias}`).then(setR), [dias]);
  useEffect(() => void api<Post[]>("/admin/posts").then((ps) => setTitulos(Object.fromEntries(ps.map((p) => [`/materias/${p.slug}`, p.title])))), []);
  if (!r) return null;
  const total = (k: "visitas" | "paginas") => r.porDia.reduce((s, d) => s + d[k], 0);
  // Todos os dias do período, inclusive os sem visita (a coluna fica vazia em vez de sumir).
  const mapa = new Map(r.porDia.map((d) => [d.dia, d]));
  const serie = Array.from({ length: r.dias }, (_, i) => {
    const dia = new Date(Date.now() - 3 * 3_600_000 - (r.dias - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { dia, visitas: mapa.get(dia)?.visitas ?? 0, paginas: mapa.get(dia)?.paginas ?? 0 };
  });
  const maxDia = Math.max(1, ...serie.map((d) => d.paginas));
  const nomeCaminho = (c: string) => {
    const semLang = c.replace(/^\/(en|it|es)(?=\/|$)/, "") || "/";
    const lang = c.match(/^\/(en|it|es)(?=\/|$)/)?.[1];
    const nome = titulos[semLang] ?? (semLang === "/" ? t.paginaInicial : semLang);
    return lang ? `${nome} (${lang.toUpperCase()})` : nome;
  };
  return (
    <div className="grid max-w-5xl gap-8">
      <Cabeca titulo={t.estatisticas}>
        <span className="flex gap-1 rounded-full bg-creme p-1 text-sm">
          {[7, 30, 90, 365].map((d) => (
            <button key={d} onClick={() => setDias(d)} aria-pressed={dias === d} className={`rounded-full px-3 py-1 ${dias === d ? "bg-terra-escura text-papel" : "text-terra-escura hover:bg-lima-clara"}`}>
              {d === 365 ? t.umAno : t.nDias(d)}
            </button>
          ))}
        </span>
      </Cabeca>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero valor={numero(total("visitas"))} rotulo={t.visitas} />
        <Numero valor={numero(total("paginas"))} rotulo={t.paginasVistas} />
        <Numero valor={numero(Math.round((total("paginas") / Math.max(1, total("visitas"))) * 10) / 10)} rotulo={t.paginasPorVisita} />
        <Numero valor={numero(r.materias.reduce((s, m) => s + m.curtidas, 0))} rotulo={t.curtidasReais} />
      </div>
      <section className="cartao-painel">
        <h2 className="mb-4 font-semibold text-terra-escura">{t.paginasPorDia}</h2>
        <div className="flex h-40 items-end gap-px" role="img" aria-label={t.paginasPorDiaAria(r.dias)}>
          {serie.map((d) => (
            <span key={d.dia} title={t.diaDica(data(d.dia + "T12:00:00", { day: "numeric", month: "short" }), d.paginas, d.visitas)} className="flex h-full min-w-0 flex-1 items-end">
              <span className="block w-full rounded-t-sm bg-lima hover:bg-mar" style={{ height: `${d.paginas ? Math.max(3, (d.paginas / maxDia) * 100) : 0}%` }} />
            </span>
          ))}
        </div>
        <p className="mt-2 flex justify-between text-xs text-terra/70">
          <span>{data(serie[0]!.dia + "T12:00:00", { day: "numeric", month: "short" })}</span>
          <span>{t.hoje}</span>
        </p>
      </section>
      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Barras titulo={t.maisVistas} linhas={r.paginas} valor={(l) => l.paginas} rotulo={(l) => nomeCaminho(l.nome)} />
        <Barras titulo={t.origens} linhas={r.origens} valor={(l) => l.visitas ?? 0} rotulo={(l) => (l.nome === "Direto" ? t.direto : l.nome)} />
        <Barras titulo={t.paises} linhas={r.paises} valor={(l) => l.visitas ?? 0} rotulo={(l) => nomePais(l.nome, idioma, t.desconhecido)} />
        <Barras titulo={t.aparelhos} linhas={r.aparelhos} valor={(l) => l.visitas ?? 0} rotulo={(l) => t.aparelho(l.nome)} />
      </div>
      <section className="cartao-painel">
        <h2 className="mb-1 font-semibold text-terra-escura">{t.recepcao}</h2>
        <p className="mb-4 text-sm text-terra/75">{t.recepcaoDica}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-terra/75">
              <tr>
                <th className="py-2 pr-3 font-medium">{t.materia}</th>
                <th className="px-2 py-2 text-right font-medium">{t.leituras}</th>
                <th className="px-2 py-2 text-right font-medium">{t.curtidas}</th>
                <th className="py-2 pl-2 text-right font-medium">{t.compartAbrev}</th>
              </tr>
            </thead>
            <tbody>
              {r.materias.map((m) => (
                <tr key={m.slug} className="border-t border-linha">
                  <td className="max-w-0 py-2 pr-3">
                    <a className="link block truncate" href={`/materias/${m.slug}`} target="_blank" rel="noreferrer" title={m.title}>
                      {m.title}
                    </a>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{numero(m.views)}</td>
                  <td className="px-2 py-2 text-right font-semibold tabular-nums">{numero(m.curtidas)}</td>
                  <td className="py-2 pl-2 text-right tabular-nums">{numero(m.compartilhamentos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
