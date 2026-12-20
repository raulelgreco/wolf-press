import { useEffect, useRef, useState } from "react";
import { api, mediaUrl, type Config } from "../../api";
import { Confirmar, msgErro, useAviso } from "../../components/admin-ui";
import { useT } from "../idioma";
import type { Textos } from "../textos";
import { Cabeca } from "../ui";
import { CORES, nomeCor } from "./aparencia";

type Cores = Config["aparencia"]["cores"];
type Tema = {
  id: string;
  nome: string;
  autor: string;
  versao: string;
  descricao: string;
  origem: "wolf" | "wordpress" | "pronto" | "anterior";
  previa: string | null;
  fundo: string | null;
  dados: { cores: Cores; fontes: { titulos: string; texto: string; marca: string }; fundo?: { modo: string } };
};
type Relatorio = { cores: { slug: string; para: keyof Cores }[]; fontes: { familia: string }[]; fora: string[] };

const nomeFonte = (t: Textos, f: string) => (f === "sistema" ? t.fonteSistema : f === "georgia" ? "Georgia" : /^[a-z]+$/.test(f) ? f[0]!.toUpperCase() + f.slice(1) : f);

/** Aparência → Temas: cores, fontes e imagens (fundo e prévia) prontas para ativar, enviar e exportar. */
export function Temas() {
  const { t } = useT();
  const avisar = useAviso();
  const arquivo = useRef<HTMLInputElement>(null);
  const [lista, setLista] = useState<{ temas: Tema[]; ativo: string | null } | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [pedindo, setPedindo] = useState("");
  const [relatorio, setRelatorio] = useState<{ nome: string; r: Relatorio } | null>(null);
  const carregar = () => api<{ temas: Tema[]; ativo: string | null }>("/admin/temas").then(setLista, (e) => avisar(msgErro(e), { erro: true }));
  useEffect(() => void carregar(), []);

  async function ativar(tema: Tema) {
    setOcupado(tema.id);
    setPedindo("");
    try {
      await api(`/admin/temas/${tema.id}/ativar`, { method: "POST" });
      avisar(t.temaAtivado(tema.nome), { acao: { rotulo: t.verSiteCurto, fazer: () => void open("/", "_blank") } });
      await carregar();
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setOcupado("");
    }
  }

  async function excluir(tema: Tema) {
    try {
      await api(`/admin/temas/${tema.id}`, { method: "DELETE" });
      await carregar();
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    }
  }

  async function enviar(f: File) {
    setOcupado("envio");
    setRelatorio(null);
    try {
      const r = await api<{ id: string; relatorio?: Relatorio }>("/admin/temas", { method: "POST", body: f, headers: { "content-type": f.name.endsWith(".json") ? "application/json" : "application/zip" } });
      await carregar();
      avisar(t.temaEnviado);
      if (r.relatorio) setRelatorio({ nome: f.name, r: r.relatorio });
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setOcupado("");
      if (arquivo.current) arquivo.current.value = "";
    }
  }

  const origem = (o: Tema["origem"]) => ({ pronto: t.origemPronto, wordpress: t.origemWordpress, anterior: t.origemAnterior, wolf: "" })[o];

  return (
    <div className="grid max-w-6xl gap-6">
      <Cabeca titulo={t.temas}>
        <span className="flex flex-wrap gap-2">
          <input ref={arquivo} type="file" accept=".zip,.json,application/zip,application/json" className="sr-only" aria-label={t.enviarTema} onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
          <button type="button" className="btn" disabled={ocupado === "envio"} onClick={() => arquivo.current?.click()}>
            {ocupado === "envio" ? t.enviando : t.enviarTema}
          </button>
          <a className="btn btn-ghost" href="/api/admin/temas/atual/zip" download>
            {t.exportarVisual}
          </a>
        </span>
      </Cabeca>
      <p className="-mt-4 max-w-3xl text-sm text-terra/80">{t.temasDica}</p>

      {relatorio && (
        <section className="cartao-painel grid gap-3 text-sm" aria-labelledby="rel-wp">
          <div className="flex items-start justify-between gap-3">
            <h2 id="rel-wp" className="font-semibold text-terra-escura">{t.relatorioTitulo(relatorio.nome)}</h2>
            <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={() => setRelatorio(null)}>
              {t.fechar}
            </button>
          </div>
          {relatorio.r.cores.length > 0 && (
            <p>
              <b>{t.relatorioCores}:</b> {relatorio.r.cores.map((c) => `${c.slug} → ${nomeCor(t, c.para)}`).join(" · ")}
            </p>
          )}
          {relatorio.r.fontes.length > 0 && (
            <p>
              <b>{t.relatorioFontes}:</b> {relatorio.r.fontes.map((f) => f.familia).join(" · ")}
            </p>
          )}
          {relatorio.r.fora.length > 0 && (
            <p>
              <b>{t.relatorioFora}:</b> {relatorio.r.fora.join(" · ")}
            </p>
          )}
          <p className="text-xs text-terra/75">{t.relatorioNota}</p>
        </section>
      )}

      {!lista ? (
        <p className="text-sm text-terra/80">{t.carregando}</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {lista.temas.map((tema) => {
            const ativo = lista.ativo === tema.id;
            const c = tema.dados.cores;
            return (
              <li key={tema.id} className={`cartao-painel flex flex-col gap-3 !p-0 overflow-hidden ${ativo ? "ring-2 ring-mar" : ""}`}>
                {tema.previa ? (
                  <img src={mediaUrl(tema.previa)} alt="" loading="lazy" className="aspect-[16/10] w-full bg-creme object-cover object-top" />
                ) : (
                  <Amostra cores={c} fundo={tema.fundo} />
                )}
                <div className="grid flex-1 content-start gap-1.5 px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-terra-escura">{tema.nome}</h2>
                    {ativo && <span className="rounded-full bg-mar-escuro px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-papel">{t.temaAtivo}</span>}
                    {origem(tema.origem) && <span className="rounded-full bg-creme px-2 py-0.5 text-[0.7rem] font-semibold text-terra-escura">{origem(tema.origem)}</span>}
                  </div>
                  {(tema.autor || tema.versao) && <p className="text-xs text-terra/75">{[tema.autor, tema.versao && `v${tema.versao}`].filter(Boolean).join(" · ")}</p>}
                  {tema.descricao && <p className="text-sm text-terra">{tema.descricao}</p>}
                  <p className="text-xs text-terra/75">{t.fontesDoTema(nomeFonte(t, tema.dados.fontes.titulos), nomeFonte(t, tema.dados.fontes.texto))}</p>
                </div>
                <div className="grid gap-2 border-t border-linha px-5 py-4">
                  {pedindo === tema.id ? (
                    <div role="alertdialog" aria-label={t.ativarTema} className="grid gap-2 text-sm">
                      <p>{t.confirmarAtivar}</p>
                      <span className="flex flex-wrap gap-2">
                        <button type="button" className="btn !min-h-9 text-sm" onClick={() => void ativar(tema)}>
                          {t.ativarTema}
                        </button>
                        <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={() => setPedindo("")}>
                          {t.cancelar}
                        </button>
                      </span>
                    </div>
                  ) : (
                    <span className="flex flex-wrap items-center gap-2">
                      {!ativo && (
                        <button type="button" className="btn !min-h-9 text-sm" disabled={!!ocupado} onClick={() => setPedindo(tema.id)}>
                          {ocupado === tema.id ? t.ativando : t.ativarTema}
                        </button>
                      )}
                      <a className="btn btn-ghost !min-h-9 text-sm" href={`/?previa-tema=${tema.id}`} target="_blank" rel="noopener">
                        {t.verNoSite}
                      </a>
                      <a className="btn btn-ghost !min-h-9 text-sm" href={`/api/admin/temas/${tema.id}/zip`} download>
                        {t.exportar}
                      </a>
                      {!ativo && <Confirmar onConfirm={() => void excluir(tema)} />}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Amostra desenhada com as cores do tema (para temas sem imagem de prévia). */
function Amostra({ cores: c, fundo }: { cores: Cores; fundo: string | null }) {
  return (
    <div
      aria-hidden="true"
      className="grid aspect-[16/10] w-full content-start gap-2 p-4"
      style={{ background: fundo ? `${c.papel} url(${mediaUrl(fundo)}) center/cover` : c.papel }}
    >
      <span className="flex items-center justify-between">
        <span className="h-2.5 w-16 rounded-full" style={{ background: c.terraEscura }} />
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-7 rounded-full" style={{ background: c.terra, opacity: 0.6 }} />
          ))}
        </span>
      </span>
      <span className="mt-3 h-4 w-3/4 rounded-md" style={{ background: c.terraEscura }} />
      <span className="h-2 w-2/3 rounded-full" style={{ background: c.terra, opacity: 0.7 }} />
      <span className="mt-1 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-10 rounded-lg" style={{ background: c.creme }} />
        ))}
      </span>
      <span className="mt-1 flex gap-2">
        <span className="h-5 w-16 rounded-full" style={{ background: c.marEscuro }} />
        <span className="h-5 w-12 rounded-full" style={{ background: c.lima }} />
      </span>
      <span className="mt-auto flex gap-1">
        {CORES.map((k) => (
          <span key={k} className="size-3 rounded-full ring-1 ring-black/10" style={{ background: c[k] }} />
        ))}
      </span>
    </div>
  );
}
