/** Peças do painel: densas e rápidas, quase sem animação (é uma ferramenta de uso frequente). */
import { CONFIG_PADRAO } from "../config-padrao";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { api, ApiError, mediaUrl, SEO_VAZIO, type Seo, type SiteData } from "../api";
import { Markdown } from "../markdown";
import { FORMATOS, formatar, type Fmt } from "../editor-formatos";
import { textosAtuais, useT } from "../admin/idioma";
import { TEXTOS, type Textos } from "../admin/textos";

// ---------- aviso (toast) ----------
type Acao = { rotulo: string; fazer: () => void };
type Opcoes = { erro?: boolean; acao?: Acao };
type Aviso = { id: number; texto: string; erro: boolean; acao?: Acao; saindo?: boolean };
const AvisoCtx = createContext<(texto: string, opcoes?: Opcoes) => void>(() => {});
export const useAviso = () => useContext(AvisoCtx);

/**
 * Avisos no canto da tela, empilhados como no Sonner: entram de baixo, saem depressa, e o tempo para enquanto
 * o mouse está em cima (dá para ler com calma). Com ação (Ver matéria, Desfazer), ficam 6 s, como os do WordPress.
 */
export function Avisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const parado = useRef(false);
  const fechar = useCallback((id: number) => {
    setLista((l) => l.map((a) => (a.id === id ? { ...a, saindo: true } : a)));
    setTimeout(() => setLista((l) => l.filter((a) => a.id !== id)), 200);
  }, []);
  const vencer = useCallback(
    (id: number, ms: number) => {
      const tentar = () => (parado.current ? setTimeout(tentar, 500) : fechar(id));
      setTimeout(tentar, ms);
    },
    [fechar],
  );
  const avisar = useCallback(
    (texto: string, { erro = false, acao }: Opcoes = {}) => {
      const id = Date.now() + Math.random();
      setLista((l) => [...l.slice(-3), { id, texto, erro, acao }]);
      vencer(id, erro || acao ? 6000 : 2800);
    },
    [vencer],
  );
  const visiveis = lista.filter((a) => !a.saindo).length;
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 grid justify-items-end gap-2"
        onMouseEnter={() => (parado.current = true)}
        onMouseLeave={() => (parado.current = false)}
      >
        {lista.map((a, i) => (
          <p
            key={a.id}
            data-saindo={a.saindo || undefined}
            style={{ "--atras": Math.max(0, visiveis - 1 - i) } as CSSProperties}
            className={`aviso flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl ${a.erro ? "bg-[#f3c7bd] text-terra-escura" : "bg-terra-escura text-papel"}`}
          >
            <span aria-hidden="true" className={`aviso-icone grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${a.erro ? "bg-[#b3402e] text-white" : "bg-lima text-terra-escura"}`}>
              {a.erro ? "!" : "✓"}
            </span>
            {a.texto}
            {a.acao && (
              <button
                type="button"
                className="rounded-lg px-2 py-1 font-semibold text-lima underline-offset-2 hover:underline"
                onClick={() => {
                  a.acao!.fazer();
                  fechar(a.id);
                }}
              >
                {a.acao.rotulo}
              </button>
            )}
          </p>
        ))}
      </div>
    </AvisoCtx.Provider>
  );
}

/** Mensagem legível de qualquer erro da API. */
// Limite conhecido: mensagens do servidor ficam em português; traduzir quando a API aceitar o idioma.
export const msgErro = (e: unknown) => (e instanceof ApiError ? e.message : textosAtuais().erroSalvar);

// ---------- campos ----------
export function Campo({
  label,
  erro,
  dica,
  children,
}: {
  label: string;
  erro?: string | undefined;
  dica?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[0.8rem] font-medium text-terra/80">{label}</span>
      {children}
      {dica && !erro && <span className="text-xs text-terra/70">{dica}</span>}
      {erro && <span className="text-xs text-[#b3402e]">{erro}</span>}
    </label>
  );
}

export async function enviarImagem(file: File) {
  return api<{ id: string }>("/admin/media", { method: "POST", body: file, headers: { "x-nome": encodeURIComponent(file.name.slice(0, 120)) } });
}

export type Midia = { id: string; mime: string; bytes: number; created_at: string; name: string; alt: string; legenda: string; descricao: string; uso: number };
/** Tipos aceitos no envio de arquivos para baixar (o servidor confere os bytes). */
export const ACEITA_ARQUIVOS = "image/jpeg,image/png,image/webp,image/avif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.zip,.mp3,.txt,.csv";
export const ehImagem = (m: Pick<Midia, "mime">) => m.mime.startsWith("image/");
/** Etiqueta de um arquivo que não é imagem: a extensão do nome, em maiúsculas. */
export function IconeArquivo({ nome, className = "" }: { nome: string; className?: string }) {
  return (
    <span className={`grid place-items-center bg-creme font-bold tracking-wider text-mar-escuro ${className}`} aria-hidden>
      {(nome.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? "?").toUpperCase()}
    </span>
  );
}
export const tamanho = (b: number) => (b > 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);

/** Janela para escolher uma imagem (ou, com arquivos, um arquivo para baixar) já enviada, com os detalhes à direita (como no WordPress). */
export function EscolherImagem({ onEscolher, onFechar, arquivos = false }: { onEscolher: (m: Midia) => void; onFechar: () => void; arquivos?: boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [lista, setLista] = useState<Midia[] | null>(null);
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    ref.current?.showModal();
    void api<Midia[]>("/admin/media").then(setLista);
  }, []);
  const q = busca.trim().toLowerCase();
  const visiveis = (lista ?? []).filter((m) => ehImagem(m) !== arquivos && (!q || m.name.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q)));
  const escolhida = lista?.find((m) => m.id === sel);
  const usar = (m: Midia) => {
    onEscolher(m);
    ref.current?.close();
  };
  return (
    <dialog ref={ref} onClose={onFechar} className="m-auto w-[min(76rem,calc(100vw-2rem))] rounded-3xl bg-papel p-0 shadow-2xl backdrop:bg-terra-escura/50">
      <div className="flex items-center justify-between gap-3 border-b border-linha p-5">
        <h2 className="text-xl font-semibold">{arquivos ? t.bibliotecaArquivos : t.bibliotecaImagens}</h2>
        <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={() => ref.current?.close()}>
          {t.fechar}
        </button>
      </div>
      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <input className="campo mb-4 w-full max-w-sm" type="search" placeholder={t.buscarImagemDica} aria-label={t.buscarImagem} value={busca} onChange={(e) => setBusca(e.target.value)} />
          {!lista ? (
            <p className="text-sm text-terra/80">{t.carregando}</p>
          ) : visiveis.length === 0 ? (
            <p className="text-sm text-terra/80">{arquivos ? t.nenhumArquivo : t.nenhumaImagem}</p>
          ) : (
            <ul className="grid max-h-[56dvh] grid-cols-3 gap-2.5 overflow-auto p-1 sm:grid-cols-4 lg:grid-cols-6">
              {visiveis.map((m) => (
                <li key={m.id}>
                  <Miniatura m={m} marcada={m.id === sel} onClick={() => setSel(m.id)} onDoubleClick={() => usar(m)} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="max-h-[60dvh] overflow-auto">
          {escolhida ? (
            <DetalhesAnexo
              m={escolhida}
              onMudou={(n) => setLista((l) => l && l.map((x) => (x.id === n.id ? n : x)))}
            />
          ) : (
            <p className="rounded-2xl bg-creme/50 p-4 text-sm text-terra/75">{t.cliqueParaDetalhes}</p>
          )}
        </div>
      </div>
      <div className="flex justify-end border-t border-linha px-5 py-4">
        <button type="button" className="btn" disabled={!escolhida} onClick={() => escolhida && usar(escolhida)}>
          {t.usarEsta}
        </button>
      </div>
    </dialog>
  );
}

/** Grupo de tipo para o filtro da biblioteca (como "Todos os tipos" do WordPress). */
export const grupoMidia = (m: Pick<Midia, "mime">) => (m.mime.startsWith("image/") ? "imagem" : m.mime.startsWith("audio/") ? "audio" : "documento");

/** Miniatura quadrada da grade, marcada quando escolhida (como na biblioteca do WordPress). */
export function Miniatura({ m, marcada, onClick, onDoubleClick }: { m: Midia; marcada: boolean; onClick: () => void; onDoubleClick?: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={marcada}
      title={m.name || m.alt}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`relative block aspect-square w-full overflow-hidden rounded-lg bg-creme outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-mar/60 ${marcada ? "ring-4 ring-mar-escuro" : "ring-1 ring-linha hover:ring-2 hover:ring-mar"}`}
    >
      {ehImagem(m) ? (
        <img src={mediaUrl(m.id)} alt={m.alt} loading="lazy" className="size-full object-cover text-[0px]" />
      ) : (
        <span className="grid size-full place-items-center gap-1 p-2">
          <IconeArquivo nome={m.name} className="size-14 rounded-lg text-lg" />
          <span className="line-clamp-2 break-all text-center text-[0.7rem] text-terra-escura">{m.name}</span>
        </span>
      )}
      {marcada && (
        <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-mar-escuro text-xs font-bold text-papel shadow">
          ✓
        </span>
      )}
    </button>
  );
}

/** Painel "Detalhes do anexo" (coluna da direita, como no WordPress): dados, campos que salvam sozinhos e ações. */
export function DetalhesAnexo({ m, onMudou, onExcluido }: { m: Midia; onMudou: (m: Midia) => void; onExcluido?: () => void }) {
  const { t, data } = useT();
  const avisar = useAviso();
  const [dim, setDim] = useState("");
  useEffect(() => setDim(""), [m.id]);
  const url = `${location.origin}/api/media/${m.id}`;
  async function salvar(campo: "name" | "alt" | "legenda" | "descricao", valor: string) {
    const v = valor.trim();
    if (v === m[campo]) return;
    try {
      await api(`/admin/media/${m.id}`, { method: "PATCH", json: { [campo]: v } });
      onMudou({ ...m, [campo]: v });
      avisar(t.campoSalvo);
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    }
  }
  const campo = (rotulo: string, k: "name" | "alt" | "legenda" | "descricao", max: number, linhas = 0, dica?: string) => (
    <label className="grid gap-1 text-xs font-semibold text-terra-escura">
      {rotulo}
      {linhas ? (
        <textarea key={m.id + k} className="campo !min-h-0 text-sm font-normal" rows={linhas} maxLength={max} defaultValue={m[k]} onBlur={(e) => void salvar(k, e.target.value)} />
      ) : (
        <input key={m.id + k} className="campo !min-h-9 text-sm font-normal" maxLength={max} defaultValue={m[k]} onBlur={(e) => void salvar(k, e.target.value)} />
      )}
      {dica && <span className="font-normal text-terra/70">{dica}</span>}
    </label>
  );
  const info: [string, string][] = [
    [t.enviadoEm, data(m.created_at, { dateStyle: "long" })],
    [t.tipoArquivo, m.mime],
    [t.tamanhoArquivo, tamanho(m.bytes)],
    ...(dim ? ([[t.dimensoes, dim]] as [string, string][]) : []),
    [t.ondeUsada, m.uso ? t.usadaEm(m.uso) : t.semUso],
  ];
  return (
    <aside aria-label={t.detalhesAnexo} className="grid content-start gap-4 rounded-2xl bg-creme/50 p-4 text-sm shadow-[inset_0_0_0_1px_var(--color-linha)]">
      <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-terra/80">{t.detalhesAnexo}</h2>
      <div className="flex gap-3">
        {ehImagem(m) ? (
          <img src={mediaUrl(m.id)} alt="" className="size-24 shrink-0 rounded-lg bg-papel object-contain ring-1 ring-linha" onLoad={(e) => setDim(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight} px`)} />
        ) : (
          <IconeArquivo nome={m.name} className="size-24 shrink-0 rounded-lg text-xl" />
        )}
        <dl className="grid min-w-0 content-start gap-0.5 text-xs">
          <dt className="sr-only">{t.tituloAnexo}</dt>
          <dd className="break-all font-semibold text-terra-escura">{m.name || t.semNome}</dd>
          {info.map(([k, v]) => (
            <div key={k} className="flex flex-wrap gap-x-1">
              <dt className="text-terra/70">{k}:</dt>
              <dd className={k === t.ondeUsada && !m.uso ? "text-[#9a6b00]" : "text-terra-escura"}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid gap-3 border-t border-linha pt-4">
        {ehImagem(m) && campo(t.textoAlternativo, "alt", 300, 2, t.textoAlternativoDica)}
        {campo(t.tituloAnexo, "name", 120)}
        {campo(t.legenda, "legenda", 500, 2)}
        {campo(t.descricaoAnexo, "descricao", 5000, 3)}
        <label className="grid gap-1 text-xs font-semibold text-terra-escura">
          {t.urlArquivo}
          <input className="campo !min-h-9 text-xs font-normal" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
        </label>
        <span className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost !min-h-9 text-xs" onClick={async () => { await navigator.clipboard.writeText(url); avisar(t.urlCopiada); }}>
            {t.copiarUrl}
          </button>
          <button
            type="button"
            className="btn btn-ghost !min-h-9 text-xs"
            onClick={async () => {
              await navigator.clipboard.writeText(ehImagem(m) ? `![${m.alt || "Descreva a imagem"}](/api/media/${m.id})` : `[${m.name || "Baixar arquivo"}](/api/media/${m.id})`);
              avisar(ehImagem(m) ? t.codigoCopiado : t.linkCopiado);
            }}
          >
            {t.copiarMarkdown}
          </button>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-linha pt-4 text-xs">
        <a className="font-semibold text-mar-escuro underline" href={mediaUrl(m.id)} target="_blank" rel="noreferrer">{t.abrirArquivo}</a>
        <a className="font-semibold text-mar-escuro underline" href={mediaUrl(m.id)} download={m.name || true}>{t.baixarArquivo}</a>
        {onExcluido &&
          (m.uso === 0 ? (
            <Confirmar
              onConfirm={async () => {
                try {
                  await api(`/admin/media/${m.id}`, { method: "DELETE" });
                  avisar(t.imagemExcluida);
                  onExcluido();
                } catch (e) {
                  avisar(msgErro(e), { erro: true });
                }
              }}
            >
              {t.excluirPermanente}
            </Confirmar>
          ) : (
            <span className="text-terra/70">{t.naoExcluiEmUso}</span>
          ))}
      </div>
    </aside>
  );
}

export function CampoImagem({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const { t } = useT();
  const avisar = useAviso();
  const [enviando, setEnviando] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  return (
    <div className="grid gap-1.5">
      {escolhendo && <EscolherImagem onEscolher={(m) => onChange(m.id)} onFechar={() => setEscolhendo(false)} />}
      <span className="text-[0.8rem] font-medium text-terra/80">{label}</span>
      <div className="flex items-center gap-4">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-papel shadow-[inset_0_0_0_1px_var(--color-linha)]">
          {value ? <img src={mediaUrl(value)} alt="" className="size-full object-cover" /> : <span className="text-xs text-terra/80">{t.semImagem}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="btn btn-ghost cursor-pointer text-sm">
            {enviando ? t.enviando : value ? t.trocar : t.enviarImagem}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={enviando}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setEnviando(true);
                try {
                  onChange((await enviarImagem(f)).id);
                } catch (err) {
                  avisar(msgErro(err), { erro: true });
                } finally {
                  setEnviando(false);
                }
              }}
            />
          </label>
          <button type="button" className="btn btn-ghost text-sm" onClick={() => setEscolhendo(true)}>
            {t.daBiblioteca}
          </button>
          {value && (
            <button type="button" className="btn btn-ghost text-sm" onClick={() => onChange(null)}>
              {t.remover}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Arquivo para baixar (repositório): enviar um novo ou escolher da biblioteca. */
export function CampoArquivo({ label, value, onChange }: { label: string; value: string | null; onChange: (id: string | null) => void }) {
  const { t } = useT();
  const avisar = useAviso();
  const [enviando, setEnviando] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [nome, setNome] = useState("");
  useEffect(() => {
    if (!value) return setNome("");
    void api<Midia[]>("/admin/media").then((l) => setNome(l.find((m) => m.id === value)?.name ?? ""));
  }, [value]);
  return (
    <div className="grid gap-1.5">
      {escolhendo && <EscolherImagem arquivos onEscolher={(m) => onChange(m.id)} onFechar={() => setEscolhendo(false)} />}
      <span className="text-[0.8rem] font-medium text-terra/80">{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        {value ? (
          <a href={mediaUrl(value)} className="flex items-center gap-3 text-sm font-medium text-terra-escura underline">
            <IconeArquivo nome={nome} className="size-12 rounded-lg text-[0.65rem]" />
            {nome || value}
          </a>
        ) : (
          <span className="text-sm text-terra/80">{t.nenhumArquivo}</span>
        )}
        <label className="btn btn-ghost cursor-pointer text-sm">
          {enviando ? t.enviando : value ? t.trocar : t.enviarArquivo}
          <input
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.zip,.mp3,.txt,.csv"
            className="sr-only"
            disabled={enviando}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setEnviando(true);
              try {
                onChange((await enviarImagem(f)).id);
              } catch (err) {
                avisar(msgErro(err), { erro: true });
              } finally {
                setEnviando(false);
              }
            }}
          />
        </label>
        <button type="button" className="btn btn-ghost text-sm" onClick={() => setEscolhendo(true)}>
          {t.daBiblioteca}
        </button>
        {value && (
          <button type="button" className="btn btn-ghost text-sm" onClick={() => onChange(null)}>
            {t.remover}
          </button>
        )}
      </div>
    </div>
  );
}

const contar = (md: string, t: Textos) => {
  const p = textoPuro(md).split(" ").filter(Boolean).length;
  return t.palavrasLeitura(p, Math.max(1, Math.round(p / 200)));
};

/** Editor de Markdown: barra de formatação, atalhos (Cmd/Ctrl+B, I, K), imagem no cursor, prévia ao lado ou no lugar. */
export function EditorTexto({ label, value, onChange, linhas = 16 }: { label: string; value: string; onChange: (v: string) => void; linhas?: number }) {
  const { t } = useT();
  const [modo, setModo] = useState<"editar" | "lado" | "previa">("editar");
  const [escolhendo, setEscolhendo] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const avisar = useAviso();
  const inserirImagem = (id: string, alt = "Descreva a imagem") => {
    const pos = ref.current?.selectionStart ?? value.length;
    onChange(`${value.slice(0, pos)}\n\n![${alt.replace(/[\[\]]/g, "")}](/api/media/${id})\n\n${value.slice(pos)}`);
  };

  function aplicar(f: Fmt) {
    const el = ref.current;
    if (!el) return;
    const r = formatar(value, el.selectionStart, el.selectionEnd, f);
    onChange(r.texto);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.ini, r.fim);
    });
  }

  const area = (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (!(e.metaKey || e.ctrlKey)) return;
        const f = FORMATOS.find((x) => x.atalho === e.key.toLowerCase());
        if (f) {
          e.preventDefault();
          aplicar(f);
        }
      }}
      rows={linhas}
      aria-label={label}
      className="campo min-h-full font-mono text-sm leading-relaxed"
    />
  );
  const previa = (
    <div className="min-h-40 overflow-auto rounded-xl bg-papel p-5 shadow-[inset_0_0_0_1px_var(--color-linha)]">
      <Markdown source={value} className="prosa text-base" />
    </div>
  );

  return (
    <div className="grid gap-1.5">
      <span className="text-[0.8rem] font-medium text-terra/80">{label}</span>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-creme/70 p-1.5">
        <div role="toolbar" aria-label={t.formatacao} className="flex flex-wrap gap-0.5">
          {FORMATOS.map((f) => (
            <button
              key={f.titulo}
              type="button"
              title={f.atalho ? `${t.nomeFormato(f.titulo)} (Cmd/Ctrl+${f.atalho.toUpperCase()})` : t.nomeFormato(f.titulo)}
              aria-label={t.nomeFormato(f.titulo)}
              disabled={modo === "previa"}
              onClick={() => aplicar(f)}
              className={`min-w-9 rounded-lg px-2 py-1.5 text-sm text-terra-escura hover:bg-papel disabled:opacity-40 ${f.rotulo === "N" ? "font-bold" : f.rotulo === "I" ? "italic" : ""}`}
            >
              {f.rotulo}
            </button>
          ))}
          <label className={`cursor-pointer rounded-lg px-2 py-1.5 text-sm text-terra-escura hover:bg-papel ${modo === "previa" ? "pointer-events-none opacity-40" : ""}`}>
            {t.enviarImagem}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  inserirImagem((await enviarImagem(f)).id);
                } catch (err) {
                  avisar(msgErro(err), { erro: true });
                }
              }}
            />
          </label>
          <button type="button" disabled={modo === "previa"} onClick={() => setEscolhendo(true)} className="rounded-lg px-2 py-1.5 text-sm text-terra-escura hover:bg-papel disabled:opacity-40">
            {t.daBiblioteca}
          </button>
          {escolhendo && <EscolherImagem onEscolher={(m) => inserirImagem(m.id, m.alt || undefined)} onFechar={() => setEscolhendo(false)} />}
        </div>
        <div className="flex gap-0.5 text-xs" role="group" aria-label={t.modoVisualizacao}>
          {(
            [
              ["editar", t.escrever],
              ["lado", t.ladoALado],
              ["previa", t.previa],
            ] as const
          ).map(([m, nome]) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={`rounded-lg px-2.5 py-1.5 ${modo === m ? "bg-terra-escura text-papel" : "text-terra/80 hover:bg-papel"} ${m === "lado" ? "hidden lg:block" : ""}`}
            >
              {nome}
            </button>
          ))}
        </div>
      </div>
      {modo === "editar" && area}
      {modo === "previa" && previa}
      {modo === "lado" && (
        <div className="grid grid-cols-2 gap-3">
          {area}
          {previa}
        </div>
      )}
      <span className="flex flex-wrap justify-between gap-2 text-xs text-terra/70">
        <span>{t.colaMarkdown}</span>
        <span>{contar(value, t)}</span>
      </span>
    </div>
  );
}

/**
 * Salvamento automático no navegador: guarda o que está sendo editado a cada pausa na digitação.
 * Se o painel fechar sem salvar, ao abrir de novo oferece recuperar. limpar() depois de salvar no servidor.
 */
export function useRascunho<T>(chave: string, valor: T, restaurar: (v: T) => void) {
  const { t: tx, data } = useT();
  const k = `painel-rascunho:${chave}`;
  const inicial = useRef(JSON.stringify(valor));
  const [guardado, setGuardado] = useState<{ v: T; t: number } | null>(() => {
    try {
      const g = JSON.parse(localStorage.getItem(k) ?? "null") as { v: T; t: number } | null;
      return g && JSON.stringify(g.v) !== inicial.current ? g : null;
    } catch {
      return null;
    }
  });
  const [salvoEm, setSalvoEm] = useState<number | null>(null);
  useEffect(() => {
    const atual = JSON.stringify(valor);
    if (atual === inicial.current) return;
    const id = setTimeout(() => {
      const t = Date.now();
      localStorage.setItem(k, JSON.stringify({ v: valor, t }));
      setSalvoEm(t);
    }, 800);
    return () => clearTimeout(id);
  }, [k, valor]);
  const limpar = useCallback(() => {
    localStorage.removeItem(k);
    setGuardado(null);
  }, [k]);
  const aviso = guardado ? (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lima-clara/70 p-4 text-sm text-terra-escura">
      <span>{tx.versaoNaoSalva(data(new Date(guardado.t).toISOString(), { dateStyle: "short", timeStyle: "short" }))}</span>
      <span className="flex gap-2">
        <button
          type="button"
          className="btn !min-h-9 text-sm"
          onClick={() => {
            restaurar(guardado.v);
            setGuardado(null);
          }}
        >
          {tx.recuperar}
        </button>
        <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={limpar}>
          {tx.descartar}
        </button>
      </span>
    </div>
  ) : null;
  const estado = salvoEm ? tx.rascunhoGuardado(data(new Date(salvoEm).toISOString(), { timeStyle: "short" })) : "";
  return { aviso, estado, limpar };
}

type Revisao = { id: string; created_at: string; title: string | null; tamanho: number };
/** Histórico de versões: lista as gravações anteriores e carrega uma delas no editor (só vale depois de salvar). */
export function Historico({ kind, refId: id, onRestaurar }: { kind: "post" | "item" | "page" | "pagina"; refId: string; onRestaurar: (dados: Record<string, unknown>) => void }) {
  const { t, data } = useT();
  const [lista, setLista] = useState<Revisao[] | null>(null);
  const avisar = useAviso();
  return (
    <details
      className="rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && !lista) void api<Revisao[]>(`/admin/revisions/${kind}/${id}`).then(setLista);
      }}
    >
      <summary className="cursor-pointer list-none p-5 font-semibold text-terra-escura">{t.historico}</summary>
      <div className="border-t border-linha p-5">
        {!lista ? (
          <p className="text-sm text-terra/80">{t.carregando}</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-terra/80">{t.semVersoes}</p>
        ) : (
          <ul className="divide-y divide-linha text-sm">
            {lista.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-medium">{data(r.created_at, { dateStyle: "short", timeStyle: "short" })}</span>
                  {r.title && <span className="block text-terra/75">{r.title}</span>}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost !min-h-9 text-sm"
                  onClick={async () => {
                    onRestaurar(await api<Record<string, unknown>>(`/admin/revision/${r.id}`));
                    avisar(t.versaoCarregada);
                  }}
                >
                  {t.carregarVersao}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

export function Confirmar({ onConfirm, children }: { onConfirm: () => void; children?: ReactNode }) {
  const { t } = useT();
  const [pedindo, setPedindo] = useState(false);
  return pedindo ? (
    <span className="flex items-center gap-2 text-sm">
      {t.temCerteza}
      <button type="button" className="btn !min-h-9 !bg-[#f3c7bd] text-sm" onClick={onConfirm}>
        {t.simExcluir}
      </button>
      <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={() => setPedindo(false)}>
        {t.cancelar}
      </button>
    </span>
  ) : (
    <button type="button" className="btn btn-ghost text-sm text-[#b3402e]" onClick={() => setPedindo(true)}>
      {children ?? t.excluir}
    </button>
  );
}

// ---------- SEO (estilo Yoast: campos, prévias e análise) ----------
type DadosSite = { nome: string; slogan: string; aparencia: SiteData["config"]["aparencia"] | null; categorias: SiteData["config"]["categorias"]["lista"] };
let dadosSite: Promise<DadosSite> | undefined;
/** Depois de salvar algo que vem em /api/site (ex.: categorias), as telas abertas depois buscam de novo. */
export const esquecerDadosSite = () => void (dadosSite = undefined);
/** Nome e slogan do site (Configurações → Geral), buscados uma vez para todo o painel. */
export function useDadosSite() {
  const [d, setD] = useState<DadosSite>({ nome: "", slogan: "", aparencia: null, categorias: [] });
  useEffect(() => {
    dadosSite ??= api<SiteData>("/site")
      .then((r) => ({ nome: r.site.name, slogan: r.site.tagline, aparencia: r.config.aparencia, categorias: r.config.categorias.lista }))
      .catch(() => ({ nome: "", slogan: "", aparencia: CONFIG_PADRAO.aparencia, categorias: [] }));
    void dadosSite.then(setD);
  }, []);
  return d;
}
const useNomeSite = () => useDadosSite().nome;

const semAcento = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const tem = (texto: string, chave: string) => !!chave && semAcento(texto).includes(semAcento(chave));
/** Texto puro do Markdown (para contar palavras e montar descrições). */
export const textoPuro = (md: string) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const cortar = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : s);

type Nota = { ok: boolean | null; texto: string };
/** As verificações da análise. ok: true = bom, false = melhorar, null = aviso leve. */
export function analisarSeo(seo: Seo, base: { title: string; description: string; caminho: string; body: string; image: string | null }, t: Textos = TEXTOS.pt): Nota[] {
  const k = seo.keyword.trim();
  const titulo = seo.title || base.title;
  const desc = seo.description || base.description;
  const palavras = textoPuro(base.body).split(" ").filter(Boolean).length;
  const primeiro = textoPuro(base.body.split(/\n\s*\n/).find((p) => p.trim() && !p.trim().startsWith("#") && !p.trim().startsWith("!")) ?? "");
  const imagens = [...base.body.matchAll(/!\[([^\]]*)\]\(/g)].map((m) => m[1] ?? "");
  const n: Nota[] = [];
  if (!k) n.push({ ok: false, texto: t.seoEscolhaChave });
  else {
    n.push({ ok: tem(titulo, k), texto: tem(titulo, k) ? t.seoChaveTitulo : t.seoPorChaveTitulo });
    n.push({ ok: tem(desc, k), texto: tem(desc, k) ? t.seoChaveDesc : t.seoPorChaveDesc });
    n.push({ ok: tem(base.caminho.replace(/-/g, " "), k), texto: tem(base.caminho.replace(/-/g, " "), k) ? t.seoChaveEndereco : t.seoPorChaveEndereco });
    if (base.body) n.push({ ok: tem(primeiro, k), texto: tem(primeiro, k) ? t.seoChavePrimeiro : t.seoPorChavePrimeiro });
  }
  const tl = titulo.length;
  n.push({ ok: tl >= 30 && tl <= 60, texto: tl < 30 ? t.seoTituloCurto(tl) : tl > 60 ? t.seoTituloLongo(tl) : t.seoTituloBom(tl) });
  const dl = desc.length;
  n.push({ ok: dl >= 120 && dl <= 160 ? true : dl === 0 ? false : null, texto: dl === 0 ? t.seoSemDesc : dl < 120 ? t.seoDescCurta(dl) : dl > 160 ? t.seoDescLonga(dl) : t.seoDescBoa(dl) });
  if (base.body) {
    n.push({ ok: palavras >= 300 ? true : palavras >= 150 ? null : false, texto: palavras >= 300 ? t.seoPalavras(palavras) : t.seoPoucasPalavras(palavras) });
    const subt = /^#{2,3}\s/m.test(base.body);
    n.push({ ok: subt || palavras < 300 ? true : null, texto: subt ? t.seoSubtitulos : t.seoSemSubtitulos });
    if (imagens.length) {
      const semDescr = imagens.filter((a) => !a.trim() || a.trim() === "Descreva a imagem").length;
      n.push({ ok: semDescr === 0, texto: semDescr ? t.seoImagensSemDescr(semDescr) : t.seoImagensOk });
    }
    const links = /\]\((https:\/\/|\/)/.test(base.body.replace(/!\[[^\]]*\]\([^)]*\)/g, ""));
    n.push({ ok: links ? true : null, texto: links ? t.seoLinks : t.seoSemLinks });
  }
  const img = seo.image || base.image;
  n.push({ ok: !!img, texto: img ? t.seoImagem : t.seoSemImagem });
  if (seo.noindex) n.push({ ok: false, texto: t.seoEscondida });
  return n;
}

function Contador({ n, min, max }: { n: number; min: number; max: number }) {
  const cor = n === 0 ? "bg-linha" : n < min ? "bg-[#e0b341]" : n > max ? "bg-[#b3402e]" : "bg-mar";
  return (
    <span className="flex items-center gap-2 text-xs text-terra/70">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-linha" aria-hidden>
        <span className={`block h-full ${cor}`} style={{ width: `${Math.min(100, (n / max) * 100)}%` }} />
      </span>
      {n} / {max}
    </span>
  );
}

/**
 * Caixa de SEO de uma página. base = o que o site usa quando o campo fica vazio (título, resumo, capa).
 * caminho = endereço sem o domínio (ex.: /materias/minha-materia).
 */
export function CaixaSeo({
  value,
  onChange,
  base,
}: {
  value: Seo | null | undefined;
  onChange: (v: Seo) => void;
  base: { title: string; description: string; caminho: string; body: string; image: string | null };
}) {
  const seo = { ...SEO_VAZIO, ...(value ?? {}) };
  const set = <K extends keyof Seo>(k: K, v: Seo[K]) => onChange({ ...seo, [k]: v });
  const { t } = useT();
  const nome = useNomeSite();
  const titulo = `${seo.title || base.title || t.tituloPagina} | ${nome}`;
  const desc = cortar(seo.description || textoPuro(base.description) || t.escrevaDescricao, 160);
  const img = seo.image || base.image;
  const notas = analisarSeo(seo, base, t);
  const boas = notas.filter((x) => x.ok === true).length;
  const nota = Math.round((boas / notas.length) * 100);
  const corNota = nota >= 80 ? "bg-mar text-papel" : nota >= 50 ? "bg-[#e0b341] text-terra-escura" : "bg-[#f3c7bd] text-terra-escura";
  const dominio = location.hostname;

  return (
    <details open className="group rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
        <span>
          <span className="font-semibold text-terra-escura">{t.seoCaixa}</span>
          <span className="block text-sm text-terra/75">{t.seoCamposVazios}</span>
        </span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${corNota}`}>{t.nota} {nota}</span>
      </summary>
      <div className="grid gap-5 border-t border-linha p-5">
        <Campo label={t.palavraChave} dica={t.palavraChaveDica}>
          <input className="campo" maxLength={80} value={seo.keyword} onChange={(e) => set("keyword", e.target.value)} />
        </Campo>
        <div className="grid gap-1.5">
          <Campo label={t.tituloGoogle}>
            <input className="campo" maxLength={90} placeholder={base.title} value={seo.title} onChange={(e) => set("title", e.target.value)} />
          </Campo>
          <Contador n={(seo.title || base.title).length} min={30} max={60} />
        </div>
        <div className="grid gap-1.5">
          <Campo label={t.descGoogle}>
            <textarea className="campo" rows={3} maxLength={300} placeholder={cortar(textoPuro(base.description), 160)} value={seo.description} onChange={(e) => set("description", e.target.value)} />
          </Campo>
          <Contador n={(seo.description || textoPuro(base.description)).length} min={120} max={160} />
        </div>
        <CampoImagem label={t.imagemCompart} value={seo.image} onChange={(v) => set("image", v)} />
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5 accent-[var(--color-mar)]" checked={seo.noindex} onChange={(e) => set("noindex", e.target.checked)} />
          {t.esconderGoogle}
        </label>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-[0.8rem] font-medium text-terra/80">{t.comoGoogle}</p>
            <div className="rounded-xl bg-white p-4 font-[Arial,sans-serif] shadow-[inset_0_0_0_1px_var(--color-linha)]">
              <p className="truncate text-xs text-[#4d5156]">
                {dominio}
                {base.caminho.replace(/\//g, " › ").replace(/^ › /, " › ")}
              </p>
              <p className="mt-1 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{titulo}</p>
              <p className="mt-1 line-clamp-2 text-sm leading-normal text-[#4d5156]">{desc}</p>
            </div>
          </div>
          <div>
            <p className="mb-2 text-[0.8rem] font-medium text-terra/80">{t.comoRedes}</p>
            <div className="overflow-hidden rounded-xl bg-white shadow-[inset_0_0_0_1px_var(--color-linha)]">
              {img ? <img src={mediaUrl(img)} alt="" className="aspect-[1.91/1] w-full object-cover" /> : <div className="grid aspect-[1.91/1] place-items-center bg-creme text-xs text-terra/70">{t.semImagem}</div>}
              <div className="p-3 font-[Arial,sans-serif]">
                <p className="text-xs uppercase text-[#65676b]">{dominio}</p>
                <p className="line-clamp-1 font-semibold text-[#050505]">{seo.title || base.title || t.tituloPagina}</p>
                <p className="line-clamp-1 text-sm text-[#65676b]">{desc}</p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[0.8rem] font-medium text-terra/80">{t.analise}</p>
          <ul className="grid gap-1.5 text-sm">
            {notas.map((x) => (
              <li key={x.texto} className="flex items-start gap-2">
                <span aria-hidden className={`mt-1.5 size-2.5 shrink-0 rounded-full ${x.ok === true ? "bg-mar" : x.ok === false ? "bg-[#b3402e]" : "bg-[#e0b341]"}`} />
                <span>
                  <span className="sr-only">{x.ok === true ? t.bom : x.ok === false ? t.melhorar : t.atencao}</span>
                  {x.texto}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
