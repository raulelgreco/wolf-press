import { useEffect, useState, type FormEvent } from "react";
import { api, SEO_VAZIO, type Item, type Pagina } from "../../api";
import { CaixaSeo, Campo, CampoArquivo, CampoImagem, Confirmar, EditorTexto, Historico, msgErro, useAviso, useRascunho } from "../../components/admin-ui";
import { camposDoItem, embedDoVideo, linkDoBotao, tipoDe, type Campo as CampoTipo } from "../../tipos";
import { Cabeca } from "../ui";
import { lerJson, slugify } from "../util";
import { useT } from "../idioma";
import { hrefDe } from "../menu";
import { useRota } from "../rota";
import type { Textos } from "../textos";

/** Tipos cuja data é de calendário (o site ordena e separa por ela). */
const DATA_DE_CALENDARIO = new Set(["eventos", "cursos"]);
const ITEM_VAZIO = { title: "", subtitle: "", place: "", date: "", url: "", image: null as string | null, body: "", sort: 0, published: true, slug: "", seo: SEO_VAZIO, tipo: "" as Item["tipo"], extra: {} as Item["extra"] };
type ItemEdit = typeof ITEM_VAZIO & { id?: string };

/** Subtipos que mudam o desenho dentro de uma página (seção da página de publicações, área/trabalho, catálogo/realizada). */
const subtipos = (tipoPagina: string, t: Textos): [string, string][] | null =>
  tipoPagina === "publicacoes"
    ? [["artigo", t.pubArtigo], ["evento", t.pubEvento], ["livro", t.pubLivro], ["capitulo", t.pubCapitulo], ["academico", t.pubAcademico]]
    : tipoPagina === "trajetoria"
      ? [["area", t.tipoArea], ["trabalho", t.tipoTrabalho]]
      : tipoPagina === "palestras"
        ? [["catalogo", t.tipoCatalogo], ["", t.tipoRealizada], ["info", t.tipoInfo]]
        : tipoPagina === "formulario"
          ? [["texto", t.campoTexto], ["email", t.campoEmail], ["telefone", t.campoTelefone], ["paragrafo", t.campoParagrafo], ["opcoes", t.campoOpcoes]]
          : null;

/** Itens de uma página (#/itens/<página>), ou o editor (#/itens/<página>/novo | <item>). Campos e rótulos vêm do tipo da página. */
export function ItensDaPagina({ paginaId, item }: { paginaId: string; item?: string }) {
  const { t, idioma } = useT();
  const { ir } = useRota();
  const [pagina, setPagina] = useState<Pagina | null | undefined>(undefined);
  const [lista, setLista] = useState<Item[] | null>(null);
  useEffect(() => {
    void api<Pagina>(`/admin/paginas/${paginaId}`).then(setPagina, () => setPagina(null));
    void api<Item[]>(`/admin/paginas/${paginaId}/itens`).then(setLista);
  }, [paginaId, item]);
  const tipo = pagina && tipoDe(pagina.tipo);
  if (pagina === null || (pagina && (!tipo || !tipo.itens)))
    return (
      <>
        <Cabeca titulo={t.paginaNaoEncontrada} />
        <a className="btn btn-ghost" href={hrefDe({ tela: "paginas" })}>
          {t.voltarLista}
        </a>
      </>
    );
  if (!pagina || !lista || !tipo || !tipo.itens) return null;
  const nomeItem = tipo.itens.nome[idioma];
  const fim = () => ir({ tela: "itens", id: paginaId });

  if (item === "novo") return <EditorItemPagina key="novo" pagina={pagina} inicial={{ ...ITEM_VAZIO, tipo: (subtipos(pagina.tipo, t)?.[0]?.[0] ?? "") as Item["tipo"] }} onFim={fim} />;
  if (item) {
    const it = lista.find((x) => x.id === item);
    if (!it)
      return (
        <>
          <Cabeca titulo={t.itemNaoEncontrado} />
          <a className="btn btn-ghost" href={hrefDe({ tela: "itens", id: paginaId })}>
            {t.voltarLista}
          </a>
        </>
      );
    return <EditorItemPagina key={item} pagina={pagina} inicial={{ ...ITEM_VAZIO, ...it, seo: { ...SEO_VAZIO, ...(it.seo ?? {}) }, extra: it.extra ?? {} }} onFim={fim} />;
  }

  return (
    <>
      <Cabeca titulo={pagina.title}>
        <button className="btn" onClick={() => ir({ tela: "itens", id: paginaId, item: "novo" })}>
          {t.novoItem(nomeItem.toLowerCase())}
        </button>
        <a className="btn btn-ghost" href={hrefDe({ tela: "paginas", sub: "editar", id: paginaId })}>
          {t.editandoPagina}
        </a>
      </Cabeca>
      {lista.length === 0 ? (
        <p className="text-terra/80">{t.nadaCadastrado}</p>
      ) : (
        <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
          {lista.map((it) => (
            <li key={it.id}>
              <button onClick={() => ir({ tela: "itens", id: paginaId, item: it.id })} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-creme">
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

function EditorItemPagina({ pagina, inicial, onFim }: { pagina: Pagina; inicial: ItemEdit; onFim: () => void }) {
  const { t, idioma } = useT();
  const avisar = useAviso();
  const tipo = tipoDe(pagina.tipo)!;
  const itens = tipo.itens as Exclude<typeof tipo.itens, false>;
  const [e_, setE] = useState<ItemEdit>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const rascunho = useRascunho(`item:${pagina.id}:${inicial.id ?? "novo"}`, e_, setE);
  const set = <K extends keyof ItemEdit>(k: K, v: ItemEdit[K]) => setE((x) => ({ ...x, [k]: v }));
  const setExtra = (x: Partial<Item["extra"]>) => setE((y) => ({ ...y, extra: { ...y.extra, ...x } }));
  const subs = subtipos(pagina.tipo, t);
  const base = `/admin/paginas/${pagina.id}/itens`;

  async function salvar(ev: FormEvent) {
    ev.preventDefault();
    setCampos({});
    const { id, ...json } = e_;
    try {
      if (id) await api(`${base}/${id}`, { method: "PUT", json });
      else await api(base, { method: "POST", json });
      rascunho.limpar();
      avisar(t.salvo);
      onFim();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    }
  }

  const texto = (c: "subtitle" | "place" | "date" | "url", rotulo: string) => (
    <Campo key={c} label={rotulo} erro={campos[c]} dica={c === "url" ? t.comecaHttps : undefined}>
      <input
        className="campo"
        type={c === "url" ? "url" : c === "date" && ((pagina.tipo === "palestras" && !e_.tipo) || DATA_DE_CALENDARIO.has(pagina.tipo)) ? "date" : "text"}
        value={e_[c]}
        onChange={(ev) => set(c, ev.target.value)}
      />
    </Campo>
  );
  const galeria = e_.extra.galeria ?? [];
  const botao = e_.extra.botao ?? { rotulo: "", link: "" };
  const campo = ({ campo: c, rotulo }: { campo: CampoTipo; rotulo: string }) => {
    if (c === "subtitle" || c === "place" || c === "date" || c === "url") return texto(c, rotulo);
    if (c === "image") return <CampoImagem key={c} label={rotulo} value={e_.image} onChange={(v) => set("image", v)} />;
    if (c === "body") return <EditorTexto key={c} label={rotulo} value={e_.body} onChange={(v) => set("body", v)} linhas={itens.paginaPropria ? 20 : 8} />;
    if (c === "preco")
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.preco"]}>
          <input className="campo" maxLength={40} value={e_.extra.preco ?? ""} onChange={(ev) => setExtra({ preco: ev.target.value })} />
        </Campo>
      );
    if (c === "cobranca") {
      const cob = e_.extra.cobranca ?? { valor: 0, inclusos: 0, adicional: 0 };
      const centavos = (v: string) => Math.max(0, Math.round(Number(v.replace(/\./g, "").replace(",", ".")) * 100) || 0);
      const reais = (n: number) => (n ? (n / 100).toFixed(2).replace(".", ",") : "");
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.cobranca"]} dica="O autor paga depois de aprovado, pelo Mercado Pago (Pix ou cartão). Deixe o valor vazio para não cobrar.">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm">
              Valor da publicação (R$)
              <input className="campo" inputMode="decimal" defaultValue={reais(cob.valor)} onBlur={(ev) => setExtra({ cobranca: { ...cob, valor: centavos(ev.target.value) } })} />
            </label>
            <label className="grid gap-1 text-sm">
              Exemplares inclusos
              <input className="campo" type="number" min={0} max={1000} value={cob.inclusos} onChange={(ev) => setExtra({ cobranca: { ...cob, inclusos: Math.max(0, Math.floor(Number(ev.target.value) || 0)) } })} />
            </label>
            <label className="grid gap-1 text-sm">
              Exemplar adicional (R$)
              <input className="campo" inputMode="decimal" defaultValue={reais(cob.adicional)} onBlur={(ev) => setExtra({ cobranca: { ...cob, adicional: centavos(ev.target.value) } })} />
            </label>
          </div>
        </Campo>
      );
    }
    if (c === "organizadores")
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.organizadores"]} dica="Separe por vírgula. Cada organizador entra com esse e-mail na área de contas do site. Não aparece no site.">
          <textarea className="campo" rows={2} maxLength={1000} value={e_.extra.organizadores ?? ""} onChange={(ev) => setExtra({ organizadores: ev.target.value })} />
        </Campo>
      );
    if (c === "categoria")
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.categoria"]}>
          <input className="campo" maxLength={60} value={e_.extra.categoria ?? ""} onChange={(ev) => setExtra({ categoria: ev.target.value })} />
        </Campo>
      );
    if (c === "botao")
      return (
        <fieldset key={c} className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-semibold text-terra-escura">{rotulo}</legend>
          <Campo label={t.textoDoBotao} erro={campos["extra.botao.rotulo"]}>
            <input className="campo" maxLength={40} value={botao.rotulo} onChange={(ev) => setExtra({ botao: { ...botao, rotulo: ev.target.value } })} />
          </Campo>
          <Campo label={t.linkDoBotaoCampo} erro={campos["extra.botao.link"] || (botao.link && !linkDoBotao(botao.link) ? t.botaoInvalido : undefined)} dica={t.linkDoBotaoDica}>
            <input className="campo" maxLength={300} value={botao.link} onChange={(ev) => setExtra({ botao: { ...botao, link: ev.target.value.trim() } })} />
          </Campo>
        </fieldset>
      );
    if (c === "galeria")
      return (
        <fieldset key={c} className="grid gap-3">
          <legend className="mb-1 text-sm font-semibold text-terra-escura">{rotulo}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {galeria.map((g, i) => (
              <div key={`${i}${g}`} className="grid gap-2">
                <CampoImagem label={`${rotulo} ${i + 1}`} value={g} onChange={(v) => setExtra({ galeria: v ? galeria.map((x, j) => (j === i ? v : x)) : galeria.filter((_, j) => j !== i) })} />
              </div>
            ))}
          </div>
          {galeria.length < 40 && (
            <NovaFoto rotulo={t.maisFotos} onEscolher={(v) => setExtra({ galeria: [...galeria, v] })} />
          )}
        </fieldset>
      );
    if (c === "fim")
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.fim"]}>
          <input className="campo" type={DATA_DE_CALENDARIO.has(pagina.tipo) ? "date" : "text"} maxLength={40} value={e_.extra.fim ?? ""} onChange={(ev) => setExtra({ fim: ev.target.value })} />
        </Campo>
      );
    if (c === "video")
      return (
        <Campo key={c} label={rotulo} erro={campos["extra.video"] || (e_.extra.video && !embedDoVideo(e_.extra.video) ? t.videoInvalido : undefined)}>
          <input className="campo" type="url" maxLength={300} value={e_.extra.video ?? ""} onChange={(ev) => setExtra({ video: ev.target.value.trim() })} />
        </Campo>
      );
    if (c === "destaque" || c === "obrigatorio")
      return (
        <label key={c} className="flex items-center gap-2 text-sm font-semibold text-terra-escura">
          <input type="checkbox" checked={!!e_.extra[c]} onChange={(ev) => setExtra({ [c]: ev.target.checked })} />
          {rotulo}
        </label>
      );
    if (c === "arquivo") return <CampoArquivo key={c} label={rotulo} value={e_.extra.arquivo ?? null} onChange={(v) => setExtra({ arquivo: v })} />;
    return null;
  };

  return (
    <form onSubmit={salvar} className="grid max-w-4xl gap-5">
      <Cabeca titulo={e_.id ? t.editarItem(itens.nome[idioma].toLowerCase()) : t.novoItem(itens.nome[idioma].toLowerCase())}>
        <button type="button" className="btn btn-ghost" onClick={onFim}>
          {t.voltar}
        </button>
      </Cabeca>
      {rascunho.aviso}
      {subs && (
        <Campo label={t.tipo} erro={campos.tipo}>
          <select className="campo" value={e_.tipo} onChange={(ev) => set("tipo", ev.target.value as Item["tipo"])}>
            {subs.map(([v, nome]) => (
              <option key={v} value={v}>
                {nome}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo label={t.titulo} erro={campos.title}>
        <input className="campo" required value={e_.title} onChange={(ev) => set("title", ev.target.value)} />
      </Campo>
      {camposDoItem(pagina.tipo, idioma)
        .filter((c) => c.campo !== "tipo")
        .map(campo)}
      {itens.paginaPropria && (
        <>
          <Campo label={t.enderecoDoItem} erro={campos.slug} dica={t.linkFica(`/${pagina.slug}/${e_.slug || e_.id || "..."}`)}>
            <input className="campo" maxLength={80} value={e_.slug} onChange={(ev) => set("slug", slugify(ev.target.value))} />
          </Campo>
          <CaixaSeo
            value={e_.seo}
            onChange={(v) => set("seo", v)}
            base={{ title: e_.title, description: e_.body, caminho: `/${pagina.slug}/${e_.slug || e_.id || "..."}`, body: e_.body, image: e_.image }}
          />
        </>
      )}
      {e_.id && (
        <Historico
          kind="item"
          refId={e_.id}
          onRestaurar={(d) =>
            setE((x) => ({
              ...x,
              ...Object.fromEntries(Object.keys(ITEM_VAZIO).filter((k) => k in d && k !== "seo" && k !== "published" && k !== "extra").map((k) => [k, d[k]])),
              seo: { ...SEO_VAZIO, ...lerJson(d.seo) },
              extra: lerJson(d.extra) as Item["extra"],
            }))
          }
        />
      )}
      <div className="flex flex-wrap items-end gap-6 rounded-2xl bg-creme p-5">
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--color-mar)]" checked={e_.published} onChange={(ev) => set("published", ev.target.checked)} />
          {t.visivelNoSite}
        </label>
        <Campo label={t.prioridade} erro={campos.sort}>
          <input className="campo w-32" type="number" min={-1000} max={1000} value={e_.sort} onChange={(ev) => set("sort", Number(ev.target.value) || 0)} />
        </Campo>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-3">
          <button className="btn">{t.salvar}</button>
          <span className="text-xs text-terra/70">{rascunho.estado}</span>
        </span>
        {e_.id && (
          <Confirmar
            onConfirm={async () => {
              await api(`${base}/${e_.id}`, { method: "DELETE" });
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

/** Uma vaga vazia para escolher mais uma foto da biblioteca; ao escolher, vira item da galeria. */
function NovaFoto({ rotulo, onEscolher }: { rotulo: string; onEscolher: (id: string) => void }) {
  const [n, setN] = useState(0);
  return <CampoImagem key={n} label={rotulo} value={null} onChange={(v) => v && (onEscolher(v), setN((x) => x + 1))} />;
}
