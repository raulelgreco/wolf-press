import { useEffect, useState, type FormEvent } from "react";
import { api, mediaUrl, type Autor } from "../../api";
import { Campo, CampoImagem, Confirmar, msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Form = Pick<Autor, "name" | "photo" | "bio" | "links">;
const VAZIO: Form = { name: "", photo: null, bio: "", links: [] };

/** Usuários → Autores: quem assina as matérias. Um é o padrão (matéria sem autor mostra ele). */
export function Autores() {
  const { t } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Autor[] | null>(null);
  const [editando, setEditando] = useState<string | "novo" | null>(null);
  const carregar = () => api<Autor[]>("/admin/authors").then(setLista);
  useEffect(() => void carregar(), []);
  if (!lista) return null;

  const acao = (fazer: () => Promise<unknown>, ok: string) =>
    fazer().then(
      () => (avisar(ok), void carregar()),
      (e) => avisar(msgErro(e), { erro: true }),
    );

  return (
    <div className="grid max-w-4xl gap-6">
      <Cabeca titulo={t.autores}>
        {!editando && (
          <button className="btn" onClick={() => setEditando("novo")}>
            {t.adicionarAutor}
          </button>
        )}
      </Cabeca>
      {editando === "novo" && <FormAutor inicial={VAZIO} onFim={(mudou) => (setEditando(null), mudou && void carregar())} />}
      <ul className="cartao-painel !p-0 divide-y divide-linha">
        {lista.map((a) =>
          editando === a.id ? (
            <li key={a.id} className="p-4">
              <FormAutor id={a.id} inicial={a} onFim={(mudou) => (setEditando(null), mudou && void carregar())} />
            </li>
          ) : (
            <li key={a.id} className="flex flex-wrap items-center gap-4 p-4">
              {a.photo ? (
                <img src={mediaUrl(a.photo)} alt="" className="size-12 rounded-full object-cover" />
              ) : (
                <span aria-hidden className="grid size-12 place-items-center rounded-full bg-mar/15 text-lg font-bold text-mar-escuro">
                  {a.name.trim().charAt(0).toUpperCase()}
                </span>
              )}
              <div className="grid min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold text-terra-escura">
                  {a.name}
                  {a.padrao && <span className="rounded-full bg-lima/60 px-2 py-0.5 text-xs font-bold text-terra-escura">{t.padrao}</span>}
                </span>
                <span className="text-sm text-terra/75">{t.nMaterias(a.posts)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button className="btn btn-ghost !min-h-9 text-sm" onClick={() => setEditando(a.id)}>
                  {t.editar}
                </button>
                {!a.padrao && (
                  <>
                    <button className="btn btn-ghost !min-h-9 text-sm" onClick={() => void acao(() => api(`/admin/authors/${a.id}/padrao`, { method: "POST" }), t.autorPadraoMudou)}>
                      {t.tornarPadrao}
                    </button>
                    <Confirmar onConfirm={() => void acao(() => api(`/admin/authors/${a.id}`, { method: "DELETE" }), t.autorExcluido)}>{t.excluir}</Confirmar>
                  </>
                )}
              </div>
            </li>
          ),
        )}
      </ul>
      <p className="text-sm text-terra/75">{t.autoresDica}</p>
    </div>
  );
}

function FormAutor({ id, inicial, onFim }: { id?: string; inicial: Form; onFim: (mudou: boolean) => void }) {
  const { t } = useT();
  const avisar = useAviso();
  const [f, setF] = useState<Form>({ name: inicial.name, photo: inicial.photo, bio: inicial.bio, links: inicial.links });
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setCampos({});
    try {
      await api(id ? `/admin/authors/${id}` : "/admin/authors", { method: id ? "PUT" : "POST", json: f });
      avisar(t.autorSalvo);
      onFim(true);
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="cartao-painel grid gap-4">
      <Campo label={t.nome} erro={campos.name}>
        <input className="campo" required maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} />
      </Campo>
      <CampoImagem label={t.foto} value={f.photo} onChange={(v) => set("photo", v)} />
      <Campo label={t.bio} erro={campos.bio}>
        <textarea className="campo min-h-24" maxLength={400} value={f.bio} onChange={(e) => set("bio", e.target.value)} />
      </Campo>
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-[0.8rem] font-medium text-terra/80">{t.redesLinks}</legend>
        {f.links.map((l, i) => (
          <div key={i} className="grid grid-cols-[10rem_1fr_auto] gap-2">
            <input className="campo" placeholder={t.nome} aria-label={t.nomeLink} value={l.label} onChange={(e) => set("links", f.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input className="campo" placeholder="https://" aria-label={t.enderecoLink} type="url" value={l.url} onChange={(e) => set("links", f.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <button type="button" className="btn btn-ghost" aria-label={`${t.remover} ${l.label || "link"}`} onClick={() => set("links", f.links.filter((_, j) => j !== i))}>
              {t.remover}
            </button>
          </div>
        ))}
        {Object.keys(campos).some((k) => k.startsWith("links")) && <p className="text-xs text-[#b3402e]">{t.confiraLinks}</p>}
        {f.links.length < 12 && (
          <button type="button" className="btn btn-ghost w-fit" onClick={() => set("links", [...f.links, { label: "", url: "" }])}>
            {t.adicionarLink}
          </button>
        )}
      </fieldset>
      <div className="flex gap-2">
        <button className="btn" disabled={salvando}>
          {salvando ? t.salvando : t.salvar}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onFim(false)}>
          {t.cancelar}
        </button>
      </div>
    </form>
  );
}
