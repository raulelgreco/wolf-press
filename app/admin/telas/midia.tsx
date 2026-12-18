import { useEffect, useState } from "react";
import { api, mediaUrl } from "../../api";
import { useT } from "../idioma";
import { ACEITA_ARQUIVOS, Campo, Confirmar, ehImagem, enviarImagem, IconeArquivo, msgErro, tamanho, useAviso, type Midia } from "../../components/admin-ui";
import { Cabeca } from "../ui";

// ---------- imagens (biblioteca) ----------
export function Imagens({ enviar = false }: { enviar?: boolean }) {
  const { t, data } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Midia[] | null>(null);
  const [filtro, setFiltro] = useState<"" | "usadas" | "soltas">("");
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);
  const carregar = () => api<Midia[]>("/admin/media").then(setLista);
  useEffect(() => void carregar(), []);
  if (!lista) return null;
  const q = busca.trim().toLowerCase();
  const visiveis = lista.filter((m) => (!filtro || (filtro === "usadas" ? m.uso > 0 : m.uso === 0)) && (!q || m.name.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q)));
  const soltas = lista.filter((m) => m.uso === 0).length;
  async function subir(files: File[]) {
    const imagens = files.filter((f) => f.type.startsWith("image/"));
    if (!imagens.length) return;
    setEnviando(true);
    let ok = 0;
    for (const f of imagens) {
      try {
        await enviarImagem(f);
        ok++;
      } catch (err) {
        avisar(`${f.name}: ${msgErro(err)}`, { erro: true });
      }
    }
    setEnviando(false);
    if (ok) avisar(t.imagensEnviadas(ok));
    void carregar();
  }

  return (
    <>
      <Cabeca titulo={t.midia}>
        <label className="btn cursor-pointer">
          {enviando ? t.enviando : t.enviarImagensEArquivos}
          <input
            type="file"
            multiple
            accept={ACEITA_ARQUIVOS}
            className="sr-only"
            disabled={enviando}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              void subir(files);
            }}
          />
        </label>
      </Cabeca>
      {enviar && (
        <label
          className="mb-6 grid cursor-pointer place-items-center gap-2 rounded-3xl border-2 border-dashed border-mar/50 bg-creme/60 px-6 py-14 text-center hover:bg-lima-clara/40"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void subir([...e.dataTransfer.files]);
          }}
        >
          <span className="text-lg font-semibold text-terra-escura">{enviando ? t.enviando : t.soltarImagens}</span>
          <span className="text-sm text-terra/75">{t.arquivosAceitos}</span>
          <input type="file" multiple accept={ACEITA_ARQUIVOS} className="sr-only" disabled={enviando} onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void subir(files);
          }} />
        </label>
      )}
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Campo label={t.buscarImagemDica}>
          <input className="campo w-64" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </Campo>
        <Campo label={t.mostrar}>
          <select className="campo" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="">{t.todasN(lista.length)}</option>
            <option value="usadas">{t.emUsoN(lista.length - soltas)}</option>
            <option value="soltas">{t.semUsoN(soltas)}</option>
          </select>
        </Campo>
      </div>
      {visiveis.length === 0 ? (
        <p className="text-terra/80">{t.nenhumaImagem}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visiveis.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
              <a href={mediaUrl(m.id)} target="_blank" rel="noreferrer">
                {ehImagem(m) ? (
                  <img src={mediaUrl(m.id)} alt={m.alt} loading="lazy" className="aspect-[16/10] w-full bg-creme object-cover" />
                ) : (
                  <IconeArquivo nome={m.name} className="aspect-[16/10] w-full text-3xl" />
                )}
              </a>
              <div className="grid gap-2 p-4 text-sm">
                <p className="truncate font-medium">{m.name || t.semNome}</p>
                <p className="text-xs text-terra/75">
                  {tamanho(m.bytes)} · {data(m.created_at, { dateStyle: "short" })} ·{" "}
                  <span className={m.uso ? "text-mar-escuro" : "text-[#9a6b00]"}>{m.uso ? t.usadaEm(m.uso) : t.semUso}</span>
                </p>
                {ehImagem(m) && (
                <input
                  className="campo !min-h-9 text-sm"
                  aria-label={t.descImagem}
                  placeholder={t.descImagemDica}
                  defaultValue={m.alt}
                  maxLength={300}
                  onBlur={async (e) => {
                    if (e.target.value.trim() === m.alt) return;
                    await api(`/admin/media/${m.id}`, { method: "PATCH", json: { alt: e.target.value } });
                    avisar(t.descSalva);
                    void carregar();
                  }}
                />
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost !min-h-9 text-xs"
                    onClick={async () => {
                      await navigator.clipboard.writeText(ehImagem(m) ? `![${m.alt || "Descreva a imagem"}](/api/media/${m.id})` : `[${m.name || "Baixar arquivo"}](/api/media/${m.id})`);
                      avisar(ehImagem(m) ? t.codigoCopiado : t.linkCopiado);
                    }}
                  >
                    {ehImagem(m) ? t.copiarTexto : t.copiarLink}
                  </button>
                  {m.uso === 0 && (
                    <Confirmar
                      onConfirm={async () => {
                        try {
                          await api(`/admin/media/${m.id}`, { method: "DELETE" });
                          avisar(t.imagemExcluida);
                          void carregar();
                        } catch (err) {
                          avisar(msgErro(err), { erro: true });
                        }
                      }}
                    />
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
