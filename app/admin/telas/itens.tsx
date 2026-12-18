import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, SEO_VAZIO, type Item, type Kind } from "../../api";
import { CaixaSeo, Campo, CampoImagem, Confirmar, EditorTexto, Historico, msgErro, useAviso, useRascunho } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { lerJson, slugify } from "../util";
import { useT } from "../idioma";
import { hrefDe } from "../menu";
import { useRota } from "../rota";
import type { Textos } from "../textos";

// ---------- artigos, atuação, palestras, projetos ----------
export type Rotulos = { titulo: string; nome: string; title: string; subtitle: string; place?: string; date: string; dateType?: "date"; url: string; body: string; image?: boolean };
export const rotulos = (t: Textos): Record<Kind, Rotulos> => ({
  artigo: { titulo: t.itArtigoTitulo, nome: t.itArtigoNome, title: t.itArtigoTitle, subtitle: t.itArtigoSubtitle, place: t.itArtigoPlace, date: t.itArtigoDate, url: t.itArtigoUrl, body: t.itResumo },
  atuacao: { titulo: t.itAtuacaoTitulo, nome: t.itAtuacaoNome, title: t.itAtuacaoTitle, subtitle: t.itAtuacaoSubtitle, place: t.itCidade, date: t.itAtuacaoDate, url: t.itAtuacaoUrl, body: t.itAtuacaoBody, image: true },
  palestra: { titulo: t.itPalestraTitulo, nome: t.itPalestraNome, title: t.itPalestraTitle, subtitle: t.itPalestraSubtitle, place: t.itPalestraPlace, date: t.itPalestraDate, dateType: "date", url: t.itPalestraUrl, body: t.itResumo, image: true },
  projeto: { titulo: t.itProjetoTitulo, nome: t.itProjetoNome, title: t.itProjetoTitle, subtitle: t.itProjetoSubtitle, date: t.itAno, url: t.itProjetoUrl, body: t.itProjetoBody, image: true },
});
export const ITEM_VAZIO = { title: "", subtitle: "", place: "", date: "", url: "", image: null as string | null, body: "", sort: 0, published: true, slug: "", seo: SEO_VAZIO, tipo: "" as Item["tipo"] };
export const tiposPub = (t: Textos) =>
  [
    ["artigo", t.pubArtigo],
    ["evento", t.pubEvento],
    ["livro", t.pubLivro],
    ["capitulo", t.pubCapitulo],
    ["academico", t.pubAcademico],
  ] as const;

export type ItemEdit = typeof ITEM_VAZIO & { id?: string };

const novoItem = (kind: Kind): ItemEdit => ({ ...ITEM_VAZIO, tipo: kind === "artigo" ? "artigo" : kind === "atuacao" ? "area" : kind === "palestra" ? "catalogo" : "" });

/** Lista de um tipo de conteúdo, ou o editor quando o endereço é novo / editar/<id>. */
export function Itens({ kind, sub, id }: { kind: Kind; sub?: string; id?: string }) {
  const { t } = useT();
  const { ir } = useRota();
  const r = rotulos(t)[kind];
  const [lista, setLista] = useState<Item[] | null>(null);
  const carregar = () => api<Item[]>(`/admin/items/${kind}`).then(setLista);
  useEffect(() => void carregar(), [kind, sub]);
  const fim = () => ir({ tela: kind });

  if (sub === "novo") return <EditorItem key="novo" kind={kind} inicial={novoItem(kind)} onFim={fim} />;
  if (sub === "editar" && id) {
    if (!lista) return null;
    const it = lista.find((x) => x.id === id);
    if (!it)
      return (
        <>
          <Cabeca titulo={t.itemNaoEncontrado} />
          <a className="btn btn-ghost" href={hrefDe({ tela: kind })}>
            {t.voltarLista}
          </a>
        </>
      );
    return <EditorItem key={id} kind={kind} inicial={{ ...it, seo: { ...SEO_VAZIO, ...(it.seo ?? {}) } }} onFim={fim} />;
  }
  if (!lista) return null;

  return (
    <>
      <Cabeca titulo={r.titulo}>
        <button className="btn" onClick={() => ir({ tela: kind, sub: "novo" })}>
          {t.adicionar}
        </button>
      </Cabeca>
      {lista.length === 0 ? (
        <p className="text-terra/80">{t.nadaCadastrado}</p>
      ) : (
        <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
          {lista.map((it) => (
            <li key={it.id}>
              <button onClick={() => ir({ tela: kind, sub: "editar", id: it.id })} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-creme">
                <span>
                  <span className="font-medium">{it.title}</span>
                  {it.subtitle && <span className="block text-sm text-terra/80">{it.subtitle}</span>}
                </span>
                <span className="shrink-0 text-sm text-terra/80">{it.published ? it.date : <span className="text-mar-escuro">{t.oculto}</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function EditorItem({ kind, inicial, onFim }: { kind: Kind; inicial: ItemEdit; onFim: () => void }) {
  const { t } = useT();
  const r = rotulos(t)[kind];
  const avisar = useAviso();
  const [editando, setEditando] = useState<ItemEdit>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const rascunho = useRascunho(`item:${kind}:${inicial.id ?? "novo"}`, editando, setEditando);
  const set = (k: keyof typeof ITEM_VAZIO, v: unknown) => setEditando((x) => ({ ...x, [k]: v }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setCampos({});
    const { id, ...json } = editando;
    try {
      if (id) await api(`/admin/items/${kind}/${id}`, { method: "PUT", json });
      else await api(`/admin/items/${kind}`, { method: "POST", json });
      rascunho.limpar();
      avisar(t.salvo);
      onFim();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    }
  }

  return (
    <form onSubmit={salvar} className="grid max-w-4xl gap-5">
      <Cabeca titulo={editando.id ? t.editarItem(r.nome) : t.novoItem(r.nome)}>
        <button type="button" className="btn btn-ghost" onClick={onFim}>
          {t.voltar}
        </button>
      </Cabeca>
      {rascunho.aviso}
      {kind === "atuacao" && (
        <Campo label={t.tipo} erro={campos.tipo}>
          <select className="campo" value={editando.tipo || "area"} onChange={(e) => set("tipo", e.target.value)}>
            <option value="area">{t.tipoArea}</option>
            <option value="trabalho">{t.tipoTrabalho}</option>
          </select>
        </Campo>
      )}
      {kind === "palestra" && (
        <Campo label={t.tipo} erro={campos.tipo}>
          <select className="campo" value={editando.tipo} onChange={(e) => set("tipo", e.target.value)}>
            <option value="">{t.tipoRealizada}</option>
            <option value="catalogo">{t.tipoCatalogo}</option>
            <option value="info">{t.tipoInfo}</option>
          </select>
        </Campo>
      )}
      {kind === "artigo" && (
        <Campo label={t.tipoPublicacao} erro={campos.tipo}>
          <select className="campo" value={editando.tipo || "artigo"} onChange={(e) => set("tipo", e.target.value)}>
            {tiposPub(t).map(([v, nome]) => (
              <option key={v} value={v}>
                {nome}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo label={r.title} erro={campos.title}>
        <input className="campo" required value={editando.title} onChange={(e) => set("title", e.target.value)} />
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo label={r.subtitle} erro={campos.subtitle}>
          <input className="campo" value={editando.subtitle} onChange={(e) => set("subtitle", e.target.value)} />
        </Campo>
        {r.place && (
          <Campo label={r.place} erro={campos.place}>
            <input className="campo" value={editando.place} onChange={(e) => set("place", e.target.value)} />
          </Campo>
        )}
        <Campo label={r.date} erro={campos.date}>
          <input className="campo" type={kind === "palestra" && editando.tipo ? "text" : (r.dateType ?? "text")} value={editando.date} onChange={(e) => set("date", e.target.value)} />
        </Campo>
        <Campo label={r.url} erro={campos.url} dica={t.comecaHttps}>
          <input className="campo" type="url" value={editando.url} onChange={(e) => set("url", e.target.value)} />
        </Campo>
      </div>
      {kind === "projeto" && (
        <Campo label={t.enderecoPagina} erro={campos.slug} dica={t.linkFica(`/projetos/${editando.slug || t.exemploProjeto}`)}>
          <input className="campo" value={editando.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
        </Campo>
      )}
      {r.image && <CampoImagem label={kind === "projeto" ? t.capaProjeto : kind === "atuacao" ? t.ilustracaoOuLogo : t.imagem} value={editando.image} onChange={(v) => set("image", v)} />}
      <EditorTexto label={r.body} value={editando.body} onChange={(v) => set("body", v)} linhas={kind === "projeto" ? 24 : 8} />
      {kind === "projeto" && (
        <CaixaSeo
          value={editando.seo}
          onChange={(v) => set("seo", v)}
          base={{ title: editando.title, description: editando.body, caminho: `/projetos/${editando.slug || editando.id || "nome-do-projeto"}`, body: editando.body, image: editando.image }}
        />
      )}
      {editando.id && (
        <Historico
          kind="item"
          refId={editando.id}
          onRestaurar={(d) =>
            setEditando((x) => ({
              ...x,
              ...Object.fromEntries(Object.keys(ITEM_VAZIO).filter((k) => k in d && k !== "seo" && k !== "published").map((k) => [k, d[k]])),
              seo: { ...SEO_VAZIO, ...lerJson(d.seo) },
            }))
          }
        />
      )}
      <div className="flex flex-wrap items-end gap-6 rounded-2xl bg-creme p-5">
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--color-mar)]" checked={editando.published} onChange={(e) => set("published", e.target.checked)} />
          {t.visivelNoSite}
        </label>
        <Campo label={t.prioridade} erro={campos.sort}>
          <input className="campo w-32" type="number" min={-1000} max={1000} value={editando.sort} onChange={(e) => set("sort", Number(e.target.value) || 0)} />
        </Campo>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-3">
          <button className="btn">{t.salvar}</button>
          <span className="text-xs text-terra/70">{rascunho.estado}</span>
        </span>
        {editando.id && (
          <Confirmar
            onConfirm={async () => {
              await api(`/admin/items/${kind}/${editando.id}`, { method: "DELETE" });
              avisar(t.movidoLixeira);
              onFim();
            }}
          >
            {t.moverLixeira}
          </Confirmar>
        )}
      </div>
    </form>
  );
}
