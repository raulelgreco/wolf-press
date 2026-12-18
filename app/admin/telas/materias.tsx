import { Fragment, useEffect, useState, type FormEvent } from "react";
import { nomesTema, opcoesTemas } from "../../temas";
import { api, type Post } from "../../api";
import { Campo, Confirmar, msgErro, useAviso, useDadosSite } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";
import { hrefDe } from "../menu";
import { useRota } from "../rota";
import { useOpcoesTela } from "../abas-tela";
import { EditorMateria } from "./editor-materia";
import { deLocal, paraLocal, semAcentos, slugify, statusDe, type Status } from "../util";
import type { NaLixeira } from "./lixeira";

/** Matérias: lista, ou o editor quando o endereço é nova / editar/<id> / duplicar/<id>. */
export function Materias({ sub, id }: { sub?: string; id?: string }) {
  const { ir } = useRota();
  const fim = () => ir({ tela: "materias" });
  if (sub === "nova") return <EditorMateria key="nova" inicial={null} onFim={fim} />;
  if ((sub === "editar" || sub === "duplicar") && id) return <CarregarMateria key={sub + id} id={id} duplicar={sub === "duplicar"} onFim={fim} />;
  return <ListaMaterias />;
}

function CarregarMateria({ id, duplicar, onFim }: { id: string; duplicar: boolean; onFim: () => void }) {
  const { t } = useT();
  const [post, setPost] = useState<Post | null | "erro">(null);
  useEffect(() => void api<Post>(`/admin/posts/${encodeURIComponent(id)}`).then(setPost, () => setPost("erro")), [id]);
  if (post === "erro")
    return (
      <>
        <Cabeca titulo={t.materiaNaoEncontrada} />
        <a className="btn btn-ghost" href={hrefDe({ tela: "materias" })}>
          {t.voltarLista}
        </a>
      </>
    );
  if (!post) return null;
  return duplicar ? <EditorMateria inicial={null} modelo={post} onFim={onFim} /> : <EditorMateria inicial={post} onFim={onFim} />;
}

type Aba = "" | Status | "lixeira";
type Opcoes = { tema: boolean; autor: boolean; data: boolean; porPagina: number };
const CHAVE_OPCOES = "painel:opcoes:materias";
const lerOpcoes = (): Opcoes => {
  try {
    return { tema: true, autor: true, data: true, porPagina: 20, ...(JSON.parse(localStorage.getItem(CHAVE_OPCOES) ?? "{}") as Partial<Opcoes>) };
  } catch {
    return { tema: true, autor: true, data: true, porPagina: 20 };
  }
};
const mesDe = (iso: string | null) => (iso ? iso.slice(0, 7) : "");

function ListaMaterias() {
  const { t, idioma, data } = useT();
  const cats = useDadosSite().categorias;
  const { ir } = useRota();
  const avisar = useAviso();
  const [lista, setLista] = useState<Post[] | null>(null);
  const [lixo, setLixo] = useState<NaLixeira[]>([]);
  const [aba, setAba] = useState<Aba>("");
  const [busca, setBusca] = useState("");
  const [tema, setTema] = useState("");
  const [mes, setMes] = useState("");
  const [autor, setAutor] = useState("");
  const [pagina, setPagina] = useState(1);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [rapida, setRapida] = useState<string | null>(null);
  const [op, setOp] = useState<Opcoes>(lerOpcoes);
  const mudarOp = (o: Partial<Opcoes>) =>
    setOp((x) => {
      const n = { ...x, ...o };
      localStorage.setItem(CHAVE_OPCOES, JSON.stringify(n));
      return n;
    });
  useOpcoesTela(
    <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <legend className="mb-2 font-semibold text-terra-escura">{t.colunas}</legend>
      <label className="flex items-center gap-2">
        <input type="checkbox" className="size-4 accent-[var(--color-mar)]" checked={op.tema} onChange={(e) => mudarOp({ tema: e.target.checked })} />
        {t.tema}
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" className="size-4 accent-[var(--color-mar)]" checked={op.autor} onChange={(e) => mudarOp({ autor: e.target.checked })} />
        {t.autor}
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" className="size-4 accent-[var(--color-mar)]" checked={op.data} onChange={(e) => mudarOp({ data: e.target.checked })} />
        {t.data}
      </label>
      <label className="flex items-center gap-2">
        {t.itensPorPagina}
        <select className="campo !min-h-9 !w-auto text-sm" value={op.porPagina} onChange={(e) => mudarOp({ porPagina: Number(e.target.value) })}>
          {[20, 50, 100].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
    </fieldset>,
    [op, t],
  );
  const carregar = () =>
    Promise.all([api<Post[]>("/admin/posts"), api<NaLixeira[]>("/admin/trash")]).then(([l, x]) => {
      setLista(l);
      setLixo(x.filter((y) => y.kind === "post"));
      setMarcadas(new Set());
    });
  useEffect(() => void carregar(), []);
  useEffect(() => setPagina(1), [aba, busca, tema, mes, autor]);
  useEffect(() => setMarcadas(new Set()), [aba, busca, tema, mes, autor, pagina]);
  if (!lista) return null;

  const nomeStatus: Record<Status, string> = { publicada: t.stPublicada, agendada: t.stAgendada, rascunho: t.stRascunho };
  const contagem = (st: Status) => lista.filter((p) => statusDe(p) === st).length;
  const q = semAcentos(busca.trim());
  const autores = [...new Map(lista.flatMap((p) => (p.autor ? [[p.autor.id, p.autor.nome] as const] : []))).entries()];
  const meses = [...new Set(lista.map((p) => mesDe(p.publishedAt)).filter(Boolean))].sort().reverse();
  const visiveis = lista.filter(
    (p) => (!aba || statusDe(p) === aba) && (!q || semAcentos(p.title).includes(q)) && (!tema || p.tema === tema) && (!mes || mesDe(p.publishedAt) === mes) && (!autor || p.autor?.id === autor),
  );
  const paginas = Math.max(1, Math.ceil(visiveis.length / op.porPagina));
  const pag = Math.min(pagina, paginas);
  const nestaPagina = visiveis.slice((pag - 1) * op.porPagina, pag * op.porPagina);
  const todas = nestaPagina.length > 0 && nestaPagina.every((p) => marcadas.has(p.id));
  const marcar = (id: string, sim: boolean) =>
    setMarcadas((m) => {
      const n = new Set(m);
      if (sim) n.add(id);
      else n.delete(id);
      return n;
    });

  async function lote(acao: "publicar" | "rascunho" | "lixeira") {
    try {
      await api("/admin/posts/lote", { method: "POST", json: { ids: [...marcadas], acao } });
      avisar(acao === "publicar" ? t.lotePublicadas : acao === "rascunho" ? t.loteRascunho : t.loteLixeira);
      void carregar();
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    }
  }
  async function lixeira(id: string) {
    try {
      await api(`/admin/posts/${id}`, { method: "DELETE" });
      avisar(t.materiaLixeira, {
        acao: {
          rotulo: t.desfazer,
          fazer: () =>
            void api(`/admin/trash/${id}/restaurar`, { method: "POST" }).then(
              () => carregar(),
              (e) => avisar(msgErro(e), { erro: true }),
            ),
        },
      });
      void carregar();
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    }
  }

  const abas: [Aba, string, number][] = [
    ["", t.todas, lista.length],
    ["publicada", t.stPublicadas, contagem("publicada")],
    ["agendada", t.stAgendadas, contagem("agendada")],
    ["rascunho", t.rascunhos, contagem("rascunho")],
    ["lixeira", t.lixeira, lixo.length],
  ];
  const acao = "rounded px-1 text-mar-escuro hover:underline";

  return (
    <>
      <Cabeca titulo={t.menuMaterias}>
        <a className="btn" href={hrefDe({ tela: "materias", sub: "nova" })}>
          {t.adicionarNova}
        </a>
      </Cabeca>
      <nav aria-label={t.situacao} className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
        {abas.map(([id, nome, n], i) => (
          <Fragment key={id || "todas"}>
            {i > 0 && <span className="text-terra/40">|</span>}
            <button onClick={() => setAba(id)} aria-current={aba === id ? "true" : undefined} className={`rounded px-1 ${aba === id ? "font-semibold text-terra-escura" : "text-mar-escuro hover:underline"}`}>
              {nome} <span className="text-terra/60">({n})</span>
            </button>
          </Fragment>
        ))}
      </nav>

      {aba === "lixeira" ? (
        <LixeiraMaterias itens={lixo} onMudou={() => void carregar()} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-2">
              {marcadas.size > 0 ? (
                <div role="toolbar" aria-label={t.acoesEmMassa} className="flex flex-wrap items-center gap-2 rounded-2xl bg-creme p-2 text-sm">
                  <span className="px-2 font-medium">{t.marcadasN(marcadas.size)}</span>
                  <button className="btn !min-h-9 text-sm" onClick={() => lote("publicar")}>
                    {t.publicar}
                  </button>
                  <button className="btn btn-ghost !min-h-9 text-sm" onClick={() => lote("rascunho")}>
                    {t.tornarRascunho}
                  </button>
                  <Confirmar onConfirm={() => lote("lixeira")}>{t.moverLixeira}</Confirmar>
                </div>
              ) : (
                <>
                  <select className="campo !min-h-10 !w-auto text-sm" aria-label={t.filtrarData} value={mes} onChange={(e) => setMes(e.target.value)}>
                    <option value="">{t.todasDatas}</option>
                    {meses.map((m) => (
                      <option key={m} value={m}>
                        {data(`${m}-15T12:00:00Z`, { month: "long", year: "numeric" })}
                      </option>
                    ))}
                  </select>
                  <select className="campo !min-h-10 !w-auto text-sm" aria-label={t.filtrarTema} value={tema} onChange={(e) => setTema(e.target.value)}>
                    <option value="">{t.todosTemas}</option>
                    {opcoesTemas(cats).map((x) => (
                      <option key={x.chave} value={x.chave}>
                        {nomesTema(cats, x.chave, null, idioma)?.tema ?? x.nome}
                      </option>
                    ))}
                  </select>
                  {autores.length > 1 && (
                    <select className="campo !min-h-10 !w-auto text-sm" aria-label={t.filtrarAutor} value={autor} onChange={(e) => setAutor(e.target.value)}>
                      <option value="">{t.todosAutores}</option>
                      {autores.map(([id, nome]) => (
                        <option key={id} value={id}>
                          {nome}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}
            </div>
            <input className="campo !min-h-10 w-64 text-sm" type="search" placeholder={t.buscarMaterias} aria-label={t.buscarMaterias} value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>

          {visiveis.length === 0 ? (
            <p className="rounded-2xl p-6 text-terra/80 shadow-[inset_0_0_0_1px_var(--color-linha)]">{lista.length ? t.nenhumaComFiltros : t.nenhumaMateria}</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-linha text-terra/75">
                  <tr>
                    <th className="w-10 py-2.5 pl-4">
                      <input type="checkbox" className="size-4 accent-[var(--color-mar)]" aria-label={t.marcarTodas} checked={todas} onChange={(e) => setMarcadas(e.target.checked ? new Set(nestaPagina.map((p) => p.id)) : new Set())} />
                    </th>
                    <th className="py-2.5 pr-3 font-medium">{t.titulo}</th>
                    {op.tema && <th className="hidden px-3 py-2.5 font-medium md:table-cell">{t.tema}</th>}
                    {op.autor && <th className="hidden px-3 py-2.5 font-medium lg:table-cell">{t.autor}</th>}
                    {op.data && <th className="px-3 py-2.5 font-medium">{t.data}</th>}
                  </tr>
                </thead>
                <tbody>
                  {nestaPagina.map((p) => {
                    const st = statusDe(p);
                    const nt = nomesTema(cats, p.tema, p.subtema, idioma);
                    if (rapida === p.id)
                      return (
                        <tr key={p.id} className="border-t border-linha bg-creme/70">
                          <td colSpan={5} className="p-4">
                            <EdicaoRapida
                              id={p.id}
                              onFim={(mudou) => {
                                setRapida(null);
                                if (mudou) void carregar();
                              }}
                            />
                          </td>
                        </tr>
                      );
                    return (
                      <tr key={p.id} className="group border-t border-linha align-top hover:bg-creme/50">
                        <td className="py-3 pl-4">
                          <input type="checkbox" className="size-4 accent-[var(--color-mar)]" aria-label={t.marcarX(p.title)} checked={marcadas.has(p.id)} onChange={(e) => marcar(p.id, e.target.checked)} />
                        </td>
                        <td className="py-3 pr-3">
                          <a className="font-semibold text-terra-escura hover:text-mar-escuro" href={hrefDe({ tela: "materias", sub: "editar", id: p.id })}>
                            {p.title}
                          </a>
                          {st !== "publicada" && <span className="font-semibold text-terra/70"> — {nomeStatus[st]}</span>}
                          {/* Como no WordPress: as ações aparecem ao passar o mouse (no celular, sempre). */}
                          <div className="mt-1 flex flex-wrap gap-x-1 text-xs md:invisible md:group-focus-within:visible md:group-hover:visible">
                            <a className={acao} href={hrefDe({ tela: "materias", sub: "editar", id: p.id })}>
                              {t.editar}
                            </a>
                            <span className="text-terra/40">|</span>
                            <button className={acao} onClick={() => setRapida(p.id)}>
                              {t.edicaoRapida}
                            </button>
                            <span className="text-terra/40">|</span>
                            <button className={acao} onClick={() => ir({ tela: "materias", sub: "duplicar", id: p.id })}>
                              {t.duplicar}
                            </button>
                            <span className="text-terra/40">|</span>
                            <button className="rounded px-1 text-[#b3402e] hover:underline" onClick={() => void lixeira(p.id)}>
                              {t.lixeira}
                            </button>
                            {st === "publicada" && (
                              <>
                                <span className="text-terra/40">|</span>
                                <a className={acao} href={`/materias/${p.slug}`} target="_blank" rel="noreferrer">
                                  {t.ver}
                                </a>
                              </>
                            )}
                          </div>
                        </td>
                        {op.tema && <td className="hidden px-3 py-3 text-terra/85 md:table-cell">{nt ? (nt.subtema ? `${nt.tema} › ${nt.subtema}` : nt.tema) : "—"}</td>}
                        {op.autor && <td className="hidden px-3 py-3 text-terra/85 lg:table-cell">{p.autor?.nome ?? "—"}</td>}
                        {op.data && (
                        <td className="px-3 py-3 text-terra/80">
                          <span className="block text-xs">{st === "rascunho" ? t.ultimaAlteracao : nomeStatus[st]}</span>
                          {data(st === "rascunho" || !p.publishedAt ? p.updatedAt : p.publishedAt, st === "agendada" ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "short" })}
                        </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex items-center justify-end gap-2 text-sm text-terra/80">
            <span>{t.itensN(visiveis.length)}</span>
            {paginas > 1 && (
              <span className="flex items-center gap-1">
                <button className="btn btn-ghost !min-h-8 px-3" disabled={pag <= 1} onClick={() => setPagina(pag - 1)} aria-label={t.paginaAnterior}>
                  ‹
                </button>
                <span className="tabular-nums">{t.paginaDe(pag, paginas)}</span>
                <button className="btn btn-ghost !min-h-8 px-3" disabled={pag >= paginas} onClick={() => setPagina(pag + 1)} aria-label={t.proximaPagina}>
                  ›
                </button>
              </span>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Edição rápida (como no WordPress): muda só título, endereço, data, situação e tema, sem abrir o editor. */
function EdicaoRapida({ id, onFim }: { id: string; onFim: (mudou: boolean) => void }) {
  const { t, idioma } = useT();
  const cats = useDadosSite().categorias;
  const avisar = useAviso();
  const [post, setPost] = useState<Post | null>(null);
  const [f, setF] = useState({ title: "", slug: "", publishedAt: "", published: false, tema: "", subtema: "" });
  const [salvando, setSalvando] = useState(false);
  useEffect(
    () =>
      void api<Post>(`/admin/posts/${id}`).then((p) => {
        setPost(p);
        setF({ title: p.title, slug: p.slug, publishedAt: paraLocal(p.publishedAt), published: p.published, tema: p.tema ?? "", subtema: p.subtema ?? "" });
      }),
    [id],
  );
  if (!post) return <p className="text-sm text-terra/75">{t.carregando}</p>;
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const p = post!;
      await api(`/admin/posts/${id}`, {
        method: "PUT",
        json: { title: f.title, slug: f.slug, excerpt: p.excerpt, body: p.body, cover: p.cover, published: f.published, publishedAt: deLocal(f.publishedAt), tema: f.tema || null, subtema: f.subtema || null, seo: p.seo },
      });
      avisar(t.materiaAtualizada, f.published && !(f.publishedAt && new Date(f.publishedAt) > new Date()) ? { acao: { rotulo: t.verMateria, fazer: () => void open(`/materias/${f.slug}`, "_blank") } } : {});
      onFim(true);
    } catch (err) {
      avisar(msgErro(err), { erro: true });
    } finally {
      setSalvando(false);
    }
  }
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <form onSubmit={salvar} className="grid gap-4">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-mar-escuro">{t.edicaoRapida}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Campo label={t.titulo}>
          <input className="campo" required maxLength={200} value={f.title} onChange={(e) => set("title", e.target.value)} />
        </Campo>
        <Campo label={t.enderecoPagina}>
          <input className="campo" required value={f.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
        </Campo>
        <Campo label={t.dataPublicacao}>
          <input type="datetime-local" className="campo" value={f.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
        </Campo>
        <Campo label={t.situacao}>
          <select className="campo" value={f.published ? "1" : "0"} onChange={(e) => set("published", e.target.value === "1")}>
            <option value="1">{t.stPublicada}</option>
            <option value="0">{t.stRascunho}</option>
          </select>
        </Campo>
        <Campo label={t.tema}>
          <select className="campo" value={f.tema} onChange={(e) => setF((x) => ({ ...x, tema: e.target.value, subtema: "" }))}>
            <option value="">{t.semTema}</option>
            {opcoesTemas(cats).map((x) => (
              <option key={x.chave} value={x.chave}>
                {nomesTema(cats, x.chave, null, idioma)?.tema ?? x.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label={t.subtema}>
          <select className="campo" value={f.subtema} disabled={!f.tema} onChange={(e) => set("subtema", e.target.value)}>
            <option value="">{t.semSubtema}</option>
            {opcoesTemas(cats).find((x) => x.chave === f.tema)?.subtemas.map((s) => (
              <option key={s.chave} value={s.chave}>
                {nomesTema(cats, f.tema, s.chave, idioma)?.subtema ?? s.nome}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <div className="flex gap-2">
        <button className="btn" disabled={salvando}>
          {salvando ? t.salvando : t.atualizar}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onFim(false)}>
          {t.cancelar}
        </button>
      </div>
    </form>
  );
}

function LixeiraMaterias({ itens, onMudou }: { itens: NaLixeira[]; onMudou: () => void }) {
  const { t, data } = useT();
  const avisar = useAviso();
  if (!itens.length) return <p className="rounded-2xl p-6 text-terra/80 shadow-[inset_0_0_0_1px_var(--color-linha)]">{t.lixeiraVazia}</p>;
  return (
    <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
      {itens.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <span className="min-w-0">
            <span className="block truncate font-medium">{x.title}</span>
            <span className="text-xs text-terra/75">{t.excluidaEm(data(x.deleted_at, { dateStyle: "short" }))}</span>
          </span>
          <span className="flex flex-wrap gap-2">
            <button
              className="btn !min-h-9 text-sm"
              onClick={async () => {
                try {
                  await api(`/admin/trash/${x.id}/restaurar`, { method: "POST" });
                  avisar(t.restaurado);
                  onMudou();
                } catch (e) {
                  avisar(msgErro(e), { erro: true });
                }
              }}
            >
              {t.restaurar}
            </button>
            <Confirmar
              onConfirm={async () => {
                await api(`/admin/trash/${x.id}`, { method: "DELETE" });
                avisar(t.excluidoSempre);
                onMudou();
              }}
            >
              {t.excluirSempre}
            </Confirmar>
          </span>
        </li>
      ))}
    </ul>
  );
}
