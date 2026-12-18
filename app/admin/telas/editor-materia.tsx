import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { nomesTema, opcoesTemas } from "../../temas";
import { api, SEO_VAZIO, type Autor, type Post } from "../../api";
import { CaixaSeo, Campo, CampoImagem, Confirmar, EditorTexto, Historico, msgErro, useAviso, useRascunho, useDadosSite } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";
import { hrefDe } from "../menu";
import { deLocal, lerJson, paraLocal, slugify } from "../util";

export function EditorMateria({ inicial, modelo, onFim }: { inicial: Post | null; modelo?: Post; onFim: () => void }) {
  const { t, idioma } = useT();
  const cats = useDadosSite().categorias;
  const avisar = useAviso();
  // Duplicar: começa como cópia em rascunho, com outro endereço.
  const base = inicial ?? (modelo ? { ...modelo, title: t.copiaDe(modelo.title), slug: `${modelo.slug}-copia`.slice(0, 120), published: false, publishedAt: null } : null);
  const [f, setF] = useState({
    title: base?.title ?? "",
    slug: base?.slug ?? "",
    excerpt: base?.excerpt ?? "",
    body: base?.body ?? "",
    cover: base?.cover ?? null,
    published: base?.published ?? false,
    publishedAt: paraLocal(base?.publishedAt ?? null),
    tema: base?.tema ?? "",
    subtema: base?.subtema ?? "",
    seo: { ...SEO_VAZIO, ...(base?.seo ?? {}) },
    authorId: base?.authorId ?? null,
  });
  const [autores, setAutores] = useState<Autor[]>([]);
  useEffect(() => void api<Autor[]>("/admin/authors").then(setAutores, () => {}), []);
  const [slugManual, setSlugManual] = useState(!!inicial);
  const rascunho = useRascunho(`post:${inicial?.id ?? (modelo ? `copia-${modelo.id}` : "nova")}`, f, setF);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const desfazerLixeira = (id: string) =>
    api(`/admin/trash/${id}/restaurar`, { method: "POST" }).then(
      () => (location.hash = hrefDe({ tela: "materias", sub: "editar", id })),
      (e) => avisar(msgErro(e), { erro: true }),
    );
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setCampos({});
    try {
      const json = { ...f, publishedAt: deLocal(f.publishedAt), tema: f.tema || null, subtema: f.subtema || null };
      if (inicial) await api(`/admin/posts/${inicial.id}`, { method: "PUT", json });
      else await api("/admin/posts", { method: "POST", json });
      rascunho.limpar();
      const noAr = f.published && !(f.publishedAt && new Date(f.publishedAt) > new Date());
      avisar(f.published ? (inicial?.published ? t.materiaAtualizada : t.materiaPublicada) : t.rascunhoSalvo, noAr ? { acao: { rotulo: t.verMateria, fazer: () => void open(`/materias/${f.slug}`, "_blank") } } : {});
      onFim();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    } finally {
      setSalvando(false);
    }
  }

  const agendada = f.published && !!f.publishedAt && new Date(f.publishedAt) > new Date();
  const rotuloBotao = !f.published ? t.salvarRascunho : agendada ? t.agendar : inicial?.published ? t.atualizar : t.publicar;
  const nomeT = (tema: string, sub: string | null, nome: string) => (sub ? nomesTema(cats, tema, sub, idioma)?.subtema : nomesTema(cats, tema, null, idioma)?.tema) ?? nome;

  return (
    <form onSubmit={salvar} className="grid max-w-6xl gap-5">
      <Cabeca titulo={inicial ? t.editarMateria : modelo ? t.copiaMateria : t.adicionarNova}>
        <button type="button" className="btn btn-ghost" onClick={onFim}>
          {t.voltarLista}
        </button>
      </Cabeca>
      {rascunho.aviso}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="grid min-w-0 gap-5">
          <Campo label={t.titulo} erro={campos.title}>
            <input
              className="campo text-lg"
              value={f.title}
              required
              maxLength={200}
              placeholder={t.adicionarTitulo}
              onChange={(e) => {
                set("title", e.target.value);
                if (!slugManual) set("slug", slugify(e.target.value));
              }}
            />
          </Campo>
          <Campo label={t.enderecoPagina} erro={campos.slug} dica={t.linkFica(`/materias/${f.slug || t.exemploMateria}`)}>
            <input
              className="campo"
              value={f.slug}
              required
              onChange={(e) => {
                setSlugManual(true);
                set("slug", slugify(e.target.value));
              }}
            />
          </Campo>
          <EditorTexto label={t.texto} value={f.body} onChange={(v) => set("body", v)} linhas={22} />
          <Campo label={t.resumoMateria} erro={campos.excerpt}>
            <textarea className="campo" rows={3} maxLength={400} value={f.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
          </Campo>
          <CaixaSeo value={f.seo} onChange={(v) => set("seo", v)} base={{ title: f.title, description: f.excerpt || f.body, caminho: `/materias/${f.slug}`, body: f.body, image: f.cover }} />
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-6">
          <Caixa titulo={t.publicarCaixa}>
            <div className="grid gap-4">
              <Campo label={t.situacao}>
                <select className="campo" value={f.published ? "1" : "0"} onChange={(e) => set("published", e.target.value === "1")}>
                  <option value="0">{t.stRascunho}</option>
                  <option value="1">{t.stPublicada}</option>
                </select>
              </Campo>
              <Campo label={t.dataPublicacaoVazia} erro={campos.publishedAt} dica={agendada ? t.agendadaDica : t.agendarDica}>
                <input type="datetime-local" className="campo" value={f.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
              </Campo>
              {rascunho.estado && <p className="text-xs text-terra/70">{rascunho.estado}</p>}
              <button className="btn w-full" disabled={salvando}>
                {salvando ? t.salvando : rotuloBotao}
              </button>
              {inicial && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linha pt-3 text-sm">
                  {inicial?.published ? (
                    <a className="link" href={`/materias/${inicial.slug}`} target="_blank" rel="noreferrer">
                      {t.verMateria}
                    </a>
                  ) : (
                    <span />
                  )}
                  {inicial && (
                    <Confirmar
                      onConfirm={async () => {
                        await api(`/admin/posts/${inicial.id}`, { method: "DELETE" });
                        avisar(t.materiaLixeira, { acao: { rotulo: t.desfazer, fazer: () => void desfazerLixeira(inicial.id) } });
                        onFim();
                      }}
                    >
                      {t.moverLixeira}
                    </Confirmar>
                  )}
                </div>
              )}
            </div>
          </Caixa>
          <Caixa titulo={t.tema}>
            <div className="grid gap-4">
              <Campo label={t.tema}>
                <select className="campo" value={f.tema} onChange={(e) => setF((x) => ({ ...x, tema: e.target.value, subtema: "" }))}>
                  <option value="">{t.semTema}</option>
                  {opcoesTemas(cats).map((x) => (
                    <option key={x.chave} value={x.chave}>
                      {nomeT(x.chave, null, x.nome)}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label={t.subtema} erro={campos.subtema}>
                <select className="campo" value={f.subtema} disabled={!f.tema} onChange={(e) => set("subtema", e.target.value)}>
                  <option value="">{f.tema ? t.semSubtema : t.escolhaTema}</option>
                  {opcoesTemas(cats).find((x) => x.chave === f.tema)?.subtemas.map((s) => (
                    <option key={s.chave} value={s.chave}>
                      {nomeT(f.tema, s.chave, s.nome)}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
          </Caixa>
          <Caixa titulo={t.autor}>
            <Campo label={t.autor} erro={campos.authorId}>
              <select className="campo" value={f.authorId ?? ""} onChange={(e) => set("authorId", e.target.value || null)}>
                <option value="">{t.autorPadraoOpcao(autores.find((a) => a.padrao)?.name ?? "")}</option>
                {autores
                  .filter((a) => !a.padrao)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </Campo>
          </Caixa>
          <Caixa titulo={t.imagemDestacada}>
            <CampoImagem label={t.capa} value={f.cover} onChange={(v) => set("cover", v)} />
          </Caixa>
          {inicial && (
            <Historico
              kind="post"
              refId={inicial.id}
              onRestaurar={(d) =>
                setF((x) => ({
                  ...x,
                  title: String(d.title ?? ""),
                  slug: String(d.slug ?? ""),
                  excerpt: String(d.excerpt ?? ""),
                  body: String(d.body ?? ""),
                  cover: (d.cover as string | null) ?? null,
                  tema: String(d.tema ?? ""),
                  subtema: String(d.subtema ?? ""),
                  seo: { ...SEO_VAZIO, ...lerJson(d.seo) },
                }))
              }
            />
          )}
        </aside>
      </div>
    </form>
  );
}

/** Caixa lateral do editor (como as do WordPress): título e conteúdo, recolhível. */
function Caixa({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details open className="group rounded-2xl bg-papel shadow-[inset_0_0_0_1px_var(--color-linha)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold text-terra-escura">
        {titulo}
        <span aria-hidden className="text-terra/60 transition-transform duration-150 group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-linha p-4">{children}</div>
    </details>
  );
}
