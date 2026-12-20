import { useEffect, useState } from "react";
import { api } from "../../api";
import { useT } from "../idioma";
import { ACEITA_ARQUIVOS, Campo, DetalhesAnexo, enviarImagem, grupoMidia, Miniatura, msgErro, useAviso, type Midia } from "../../components/admin-ui";
import { Cabeca } from "../ui";

// ---------- imagens (biblioteca) ----------
export function Imagens({ enviar = false }: { enviar?: boolean }) {
  const { t } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Midia[] | null>(null);
  const [filtro, setFiltro] = useState<"" | "usadas" | "soltas">("");
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<"" | "imagem" | "documento" | "audio">("");
  const [sel, setSel] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const carregar = () => api<Midia[]>("/admin/media").then(setLista);
  useEffect(() => void carregar(), []);
  if (!lista) return null;
  const q = busca.trim().toLowerCase();
  const visiveis = lista.filter((m) => (!filtro || (filtro === "usadas" ? m.uso > 0 : m.uso === 0)) && (!tipo || grupoMidia(m) === tipo) && (!q || m.name.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q)));
  const soltas = lista.filter((m) => m.uso === 0).length;
  const escolhida = lista.find((m) => m.id === sel);
  async function subir(files: File[]) {
    const imagens = files;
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
        <Campo label={t.tipo}>
          <select className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
            <option value="">{t.todosTipos}</option>
            <option value="imagem">{t.soImagens}</option>
            <option value="documento">{t.soDocumentos}</option>
            <option value="audio">{t.soAudio}</option>
          </select>
        </Campo>
        <Campo label={t.mostrar}>
          <select className="campo" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="">{t.todasN(lista.length)}</option>
            <option value="usadas">{t.emUsoN(lista.length - soltas)}</option>
            <option value="soltas">{t.semUsoN(soltas)}</option>
          </select>
        </Campo>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {visiveis.length === 0 ? (
          <p className="text-terra/80">{t.nenhumaImagem}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">
            {visiveis.map((m) => (
              <li key={m.id}>
                <Miniatura m={m} marcada={m.id === sel} onClick={() => setSel(m.id === sel ? null : m.id)} />
              </li>
            ))}
          </ul>
        )}
        <div className="max-lg:order-first lg:sticky lg:top-6">
          {escolhida ? (
            <DetalhesAnexo
              m={escolhida}
              onMudou={(n) => setLista((l) => l && l.map((x) => (x.id === n.id ? n : x)))}
              onExcluido={() => {
                setSel(null);
                void carregar();
              }}
            />
          ) : (
            <p className="rounded-2xl bg-creme/50 p-4 text-sm text-terra/75 max-lg:hidden">{t.cliqueParaDetalhes}</p>
          )}
        </div>
      </div>
    </>
  );
}
