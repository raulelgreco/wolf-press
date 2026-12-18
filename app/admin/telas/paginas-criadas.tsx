import { useEffect, useState, type FormEvent } from "react";
import { api, SEO_VAZIO, type Pagina } from "../../api";
import { CaixaSeo, Campo, CampoImagem, Confirmar, EditorTexto, Historico, msgErro, useAviso, useDadosSite, useRascunho } from "../../components/admin-ui";
import { TIPOS_PAGINA, tipoDe } from "../../tipos";
import { Cabeca } from "../ui";
import { lerJson, slugify } from "../util";
import { useT } from "../idioma";
import { hrefDe } from "../menu";
import { useRota } from "../rota";

type PaginaLista = Pagina & { itens: number };
type PaginaEdit = Omit<Pagina, "id" | "seo"> & { id?: string; seo: typeof SEO_VAZIO };

/** Páginas → Todas / Adicionar nova / editar/<id>. Só a página inicial é fixa; as outras nascem aqui com um tipo. */
export function PaginasCriadas({ sub, id }: { sub?: string; id?: string }) {
  const { t, idioma } = useT();
  const { ir } = useRota();
  const [lista, setLista] = useState<PaginaLista[] | null>(null);
  useEffect(() => void api<PaginaLista[]>("/admin/paginas").then(setLista), [sub, id]);

  if (sub === "nova") return <NovaPagina />;
  if (sub === "editar" && id) {
    if (!lista) return null;
    const p = lista.find((x) => x.id === id);
    if (!p)
      return (
        <>
          <Cabeca titulo={t.paginaNaoEncontrada} />
          <a className="btn btn-ghost" href={hrefDe({ tela: "paginas" })}>
            {t.voltarLista}
          </a>
        </>
      );
    return <EditorPagina key={id} inicial={{ ...p, seo: { ...SEO_VAZIO, ...(p.seo ?? {}) } }} />;
  }
  if (!lista) return null;
  return (
    <>
      <Cabeca titulo={t.paginas}>
        <button className="btn" onClick={() => ir({ tela: "paginas", sub: "nova" })}>
          {t.novaPagina}
        </button>
      </Cabeca>
      {lista.length === 0 ? (
        <p className="text-terra/80">{t.nenhumaPagina}</p>
      ) : (
        <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
          {lista.map((p) => {
            const tipo = tipoDe(p.tipo);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                <a href={hrefDe({ tela: "paginas", sub: "editar", id: p.id })} className="min-w-0 flex-1 basis-full hover:underline sm:basis-0">
                  <span className="font-medium">{p.title}</span>
                  {!p.published && <span className="ml-2 text-sm font-semibold text-mar-escuro">— {t.emRascunhoPagina}</span>}
                  <span className="block text-sm text-terra/75">
                    /{p.slug} · {tipo?.nome[idioma] ?? p.tipo}
                  </span>
                </a>
                {tipo?.itens && (
                  <a className="btn btn-ghost !min-h-9 text-sm" href={hrefDe({ tela: "itens", id: p.id })}>
                    {t.verItens} ({p.itens})
                  </a>
                )}
                {p.published && (
                  <a className="text-sm text-terra/80 hover:text-terra-escura" href={`/${p.slug}`} target="_blank" rel="noreferrer">
                    {t.abrirNoSite} ↗
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** Adicionar nova: nome, tipo (cartões) e endereço sugerido do nome. Cria em rascunho e abre o editor. */
function NovaPagina() {
  const { t, idioma } = useT();
  const { ir } = useRota();
  const avisar = useAviso();
  const [nome, setNome] = useState("");
  const [slug, setSlug] = useState("");
  const [mexeuSlug, setMexeuSlug] = useState(false);
  const [tipo, setTipo] = useState("texto");
  const [campos, setCampos] = useState<Record<string, string>>({});

  async function criar(e: FormEvent) {
    e.preventDefault();
    setCampos({});
    try {
      const modelo = tipoDe(tipo)!.modelos[0]!.id;
      const r = await api<{ id: string }>("/admin/paginas", { method: "POST", json: { title: nome, slug: slug || slugify(nome), tipo, modelo, published: false } });
      ir({ tela: "paginas", sub: "editar", id: r.id });
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    }
  }

  return (
    <form onSubmit={criar} className="grid max-w-5xl gap-5">
      <Cabeca titulo={t.novaPagina} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo label={t.nomeDaPagina} erro={campos.title}>
          <input
            className="campo"
            required
            maxLength={120}
            value={nome}
            onChange={(e) => {
              setNome(e.target.value);
              if (!mexeuSlug) setSlug(slugify(e.target.value));
            }}
          />
        </Campo>
        <Campo label={t.colEndereco} erro={campos.slug} dica={t.linkFica(`/${slug || "..."}`)}>
          <input
            className="campo"
            required
            maxLength={80}
            value={slug}
            onChange={(e) => {
              setMexeuSlug(true);
              setSlug(slugify(e.target.value));
            }}
          />
        </Campo>
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-semibold text-terra-escura">{t.tipoDaPagina}</legend>
        <p className="text-sm text-terra/75">{t.tipoNaoMuda}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TIPOS_PAGINA.map((x) => (
            <label
              key={x.id}
              className={`cartao-painel grid cursor-pointer gap-1 transition-shadow ${tipo === x.id ? "shadow-[inset_0_0_0_2px_var(--color-mar)]" : ""}`}
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="tipo" className="size-4 accent-[var(--color-mar)]" checked={tipo === x.id} onChange={() => setTipo(x.id)} />
                <strong className="font-semibold text-terra-escura">{x.nome[idioma]}</strong>
              </span>
              <span className="text-sm text-terra/75">{x.descricao[idioma]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn w-fit">{t.criarPagina}</button>
    </form>
  );
}

function EditorPagina({ inicial }: { inicial: PaginaEdit }) {
  const { t, idioma } = useT();
  const { ir } = useRota();
  const avisar = useAviso();
  const { categorias } = useDadosSite();
  const [p, setP] = useState<PaginaEdit>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const rascunho = useRascunho(`pagina:${inicial.id}`, p, setP);
  const set = <K extends keyof PaginaEdit>(k: K, v: PaginaEdit[K]) => setP((x) => ({ ...x, [k]: v }));
  const tipo = tipoDe(p.tipo);
  const cats = p.opcoes.categorias ?? [];

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setCampos({});
    const { id, ...json } = p;
    try {
      await api(`/admin/paginas/${id}`, { method: "PUT", json });
      rascunho.limpar();
      avisar(t.salvo);
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    }
  }

  return (
    <form onSubmit={salvar} className="grid max-w-4xl gap-5">
      <Cabeca titulo={t.editandoPagina}>
        {tipo?.itens && (
          <a className="btn btn-ghost" href={hrefDe({ tela: "itens", id: p.id })}>
            {t.verItens}
          </a>
        )}
        <a className="btn btn-ghost" href={hrefDe({ tela: "paginas" })}>
          {t.voltar}
        </a>
      </Cabeca>
      {rascunho.aviso}
      <p className="text-sm text-terra/75">
        {t.tipo}: <strong>{tipo?.nome[idioma] ?? p.tipo}</strong>
      </p>
      <Campo label={t.titulo} erro={campos.title}>
        <input className="campo" required maxLength={120} value={p.title} onChange={(e) => set("title", e.target.value)} />
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo label={t.colEndereco} erro={campos.slug} dica={t.linkFica(`/${p.slug}`)}>
          <input className="campo" required maxLength={80} value={p.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
        </Campo>
        {tipo && tipo.modelos.length > 1 && (
          <Campo label={t.desenhoDaPagina} erro={campos.modelo}>
            <select className="campo" value={p.modelo} onChange={(e) => set("modelo", e.target.value)}>
              {tipo.modelos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome[idioma]}
                </option>
              ))}
            </select>
          </Campo>
        )}
      </div>
      <Campo label={t.fraseAberturaPagina} erro={campos.lead}>
        <textarea className="campo min-h-20" maxLength={400} value={p.lead} onChange={(e) => set("lead", e.target.value)} />
      </Campo>
      {p.tipo === "noticias" && categorias.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold text-terra-escura">{t.categoriasDaPagina}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {categorias.map((c) => (
              <label key={c.chave} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-mar)]"
                  checked={cats.includes(c.chave)}
                  onChange={(e) => set("opcoes", { ...p.opcoes, categorias: e.target.checked ? [...cats, c.chave] : cats.filter((x) => x !== c.chave) })}
                />
                {c.nomes[idioma] || c.nomes.pt}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <CampoImagem label={t.fotoDaPagina} value={p.foto} onChange={(v) => set("foto", v)} />
      <EditorTexto label={t.textoDaPagina} value={p.body} onChange={(v) => set("body", v)} />
      {p.tipo === "trajetoria" && <EditorTexto label={t.textoFinal} value={p.opcoes.fim ?? ""} onChange={(v) => set("opcoes", { ...p.opcoes, fim: v })} linhas={8} />}
      <CaixaSeo value={p.seo} onChange={(v) => set("seo", v)} base={{ title: p.title, description: p.lead || p.body, caminho: `/${p.slug}`, body: p.body, image: p.foto }} />
      {p.id && (
        <Historico
          kind="pagina"
          refId={p.id}
          onRestaurar={(d) =>
            setP((x) => ({
              ...x,
              ...Object.fromEntries(["title", "slug", "modelo", "lead", "body", "foto"].filter((k) => k in d).map((k) => [k, d[k]])),
              opcoes: lerJson(d.opcoes) as PaginaEdit["opcoes"],
              seo: { ...SEO_VAZIO, ...lerJson(d.seo) },
            }))
          }
        />
      )}
      <label className="flex min-h-11 items-center gap-3 rounded-2xl bg-creme p-5">
        <input type="checkbox" className="size-5 accent-[var(--color-mar)]" checked={p.published} onChange={(e) => set("published", e.target.checked)} />
        {t.publicadaNoSite}
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-3">
          <button className="btn">{t.salvar}</button>
          <span className="text-xs text-terra/70">{rascunho.estado}</span>
        </span>
        <Confirmar
          onConfirm={async () => {
            await api(`/admin/paginas/${p.id}`, { method: "DELETE" });
            avisar(t.movidoLixeira);
            ir({ tela: "paginas" });
          }}
        >
          {t.moverLixeira}
        </Confirmar>
      </div>
    </form>
  );
}
