// Leitura e avaliação de um texto enviado a uma chamada. Organizador: seleciona um trecho, grifa em amarelo com
// comentário e decide. Autor: vê grifos e parecer depois da decisão, baixa o Word comentado e manda nova versão.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, redirect, useRevalidator } from "react-router";
import type { Route } from "./+types/conta-texto";
import { api, ApiError, fmtData, fmtReais, tituloSite } from "../api";
import { SITUACAO } from "./conta";

type Nota = { id: string; p: number; inicio: number; fim: number; trecho: string; comentario: string; autor: string };
type Rodada = { numero: number; decisao: string; parecer: string; enviado: string; decidido: string; notas: number };
type Texto = {
  id: string;
  titulo: string;
  resumo: string;
  coautores: string;
  situacao: string;
  chamada: string;
  autor: string;
  email: string;
  enviado: string;
  versao: number;
  html: string;
  papel: "autor" | "organizador";
  notas: Nota[];
  rodadas: Rodada[];
  cobranca: { valor: number; inclusos: number; adicional: number } | null;
  pedido: { status: string; valor: number; adicionais: number; endereco: Endereco; pago: string | null } | null;
};
type Endereco = { destinatario: string; cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string; telefone: string };

export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  // Volta do Mercado Pago: confere o pagamento na hora (o aviso do Mercado Pago pode demorar).
  const q = new URL(request.url).searchParams;
  const pg = q.get("payment_id") ?? q.get("collection_id");
  if (q.get("pagamento") === "retorno" && pg && pg !== "null")
    await api(`/conta/submissoes/${encodeURIComponent(params.id)}/pedido/conferir`, { method: "POST", json: { pagamento: pg } }).catch(() => null);
  try {
    return { texto: await api<Texto>(`/conta/submissoes/${encodeURIComponent(params.id)}`) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return redirect(`/conta/entrar?destino=/conta/textos/${params.id}`);
    throw e;
  }
}

export function meta({ matches, loaderData }: Route.MetaArgs) {
  return [{ title: tituloSite(loaderData?.texto.titulo ?? "Texto", matches) }, { name: "robots", content: "noindex" }];
}

// ---------- posições no texto (iguais às do servidor: sem as chamadas de nota <sup>) ----------
const textos = (bloco: Element) => {
  const w = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("sup") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const out: Text[] = [];
  while (w.nextNode()) out.push(w.currentNode as Text);
  return out;
};
const posicao = (bloco: Element, no: Node, off: number) => {
  const r = document.createRange();
  r.setStart(bloco, 0);
  r.setEnd(no, off);
  const f = r.cloneContents();
  f.querySelectorAll("sup").forEach((s) => s.remove());
  return f.textContent?.length ?? 0;
};
function grifar(bloco: Element, inicio: number, fim: number, titulo: string) {
  let pos = 0;
  for (const t of textos(bloco)) {
    const a = pos;
    const b = pos + t.length;
    pos = b;
    if (b <= inicio || a >= fim) continue;
    let alvo = t;
    if (inicio > a) alvo = alvo.splitText(inicio - a);
    if (fim < b) alvo.splitText(fim - Math.max(a, inicio));
    const m = document.createElement("mark");
    m.className = "grifo-nota";
    m.title = titulo;
    alvo.parentNode!.insertBefore(m, alvo);
    m.appendChild(alvo);
  }
}

type Selecao = { p: number; inicio: number; fim: number; trecho: string };

export default function TextoEnviado({ loaderData: { texto: t } }: Route.ComponentProps) {
  const { revalidate } = useRevalidator();
  const artigo = useRef<HTMLElement>(null);
  const [sel, setSel] = useState<Selecao | null>(null);
  const [aviso, setAviso] = useState("");
  const avaliando = t.papel === "organizador" && t.situacao === "enviado";

  // O HTML vem do servidor (worker/docx.ts: só marcas dele, texto escapado); os grifos entram por cima.
  useEffect(() => {
    const el = artigo.current;
    if (!el) return;
    el.innerHTML = t.html;
    for (const n of t.notas) {
      const b = el.querySelector(`[data-p="${n.p}"]`);
      if (b) grifar(b, n.inicio, n.fim, n.comentario);
    }
  }, [t.html, t.notas]);

  function aoSelecionar() {
    if (!avaliando) return;
    const s = window.getSelection();
    if (!s || s.isCollapsed || !artigo.current) return;
    const r = s.getRangeAt(0);
    const b1 = (r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement)?.closest("[data-p]");
    const b2 = (r.endContainer.nodeType === 1 ? (r.endContainer as Element) : r.endContainer.parentElement)?.closest("[data-p]");
    if (!b1 || !artigo.current.contains(b1)) return;
    if (b1 !== b2) return setAviso("Selecione dentro de um único parágrafo.");
    const inicio = posicao(b1, r.startContainer, r.startOffset);
    const fim = posicao(b1, r.endContainer, r.endOffset);
    const trecho = textos(b1).map((x) => x.data).join("").slice(inicio, fim);
    if (!trecho.trim()) return;
    setAviso("");
    setSel({ p: Number(b1.getAttribute("data-p")), inicio, fim, trecho });
  }

  return (
    <div className="container-site max-w-3xl pt-10 pb-40 sm:pt-14">
      <Link to="/conta" className="text-sm text-mar-escuro underline">
        ‹ Minha área
      </Link>
      <p className="mt-6 text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">{t.chamada}</p>
      <h1 className="mt-2 text-[clamp(2rem,4.5vw,3rem)] font-bold leading-tight tracking-[-0.02em] text-terra-escura">{t.titulo}</h1>
      <p className="mt-3 text-left text-terra">
        {t.autor || t.email}
        {t.coautores && `, com ${t.coautores}`} · enviado em {fmtData(t.enviado, { day: "numeric", month: "long", year: "numeric" })} · versão {t.versao}
      </p>
      <p className="mt-4 inline-block rounded-full bg-creme px-3 py-1 text-sm font-semibold text-terra-escura">{SITUACAO[t.situacao] ?? t.situacao}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`/api/conta/submissoes/${t.id}/arquivo`} className="btn btn-ghost">
          {t.notas.length ? "Baixar o Word com os comentários" : "Baixar o Word"}
        </a>
      </div>

      {t.situacao === "aprovado" && (t.pedido?.status === "pago" || t.papel === "autor") && <Pagamento texto={t} />}

      {t.papel === "autor" && t.situacao === "aprovado_modificacoes" && <NovaVersao id={t.id} parecer={t.rodadas[0]?.parecer ?? ""} aoEnviar={revalidate} />}

      <section className="mt-10 rounded-[1.5rem] bg-creme/60 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">Resumo</h2>
        <p className="mt-2 whitespace-pre-line text-left text-terra-escura">{t.resumo}</p>
      </section>

      {avaliando && (
        <p className="mt-8 rounded-[1rem] border border-linha p-4 text-left text-sm text-terra">
          Para comentar, selecione um trecho do texto: ele fica grifado em amarelo e o comentário vai para o autor, aqui e no Word. No fim da página, escolha a decisão.
        </p>
      )}
      {aviso && (
        <p role="alert" className="mt-4 text-[#b3402e]">
          {aviso}
        </p>
      )}

      <article ref={artigo} onMouseUp={aoSelecionar} onKeyUp={aoSelecionar} onTouchEnd={aoSelecionar} className="prosa texto-enviado mt-8" />

      {t.notas.length > 0 && <Comentarios texto={t} podeApagar={avaliando} aoMudar={revalidate} />}
      {avaliando && <Decisao id={t.id} aoDecidir={revalidate} />}
      {t.rodadas.length > 0 && <Historico texto={t} />}

      {sel && <NovoGrifo id={t.id} sel={sel} fechar={() => setSel(null)} aoSalvar={revalidate} />}
    </div>
  );
}

const subtitulo = "text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro";

function NovoGrifo({ id, sel, fechar, aoSalvar }: { id: string; sel: Selecao; fechar: () => void; aoSalvar: () => void }) {
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState("");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/conta/submissoes/${id}/notas`, { method: "POST", json: { ...sel, comentario } });
      window.getSelection()?.removeAllRanges();
      fechar();
      aoSalvar();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    }
  }
  return (
    <form onSubmit={salvar} className="surgir fixed inset-x-3 bottom-3 z-50 mx-auto grid max-w-2xl gap-3 rounded-[1.25rem] bg-papel p-5 shadow-[0_20px_50px_-15px_rgb(0_0_0/0.35),inset_0_0_0_1px_var(--color-linha)]">
      <p className="line-clamp-2 text-left text-sm text-terra">
        Trecho: <mark className="grifo-nota">{sel.trecho}</mark>
      </p>
      <textarea className="campo" rows={3} maxLength={3000} required autoFocus placeholder="Seu comentário ou sugestão de mudança" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-lima">
          Grifar e comentar
        </button>
        <button type="button" className="btn btn-ghost" onClick={fechar}>
          Cancelar
        </button>
      </div>
      {erro && <p className="text-[#b3402e]">{erro}</p>}
    </form>
  );
}

function Comentarios({ texto: t, podeApagar, aoMudar }: { texto: Texto; podeApagar: boolean; aoMudar: () => void }) {
  const apagar = async (n: string) => {
    await api(`/conta/submissoes/${t.id}/notas/${n}`, { method: "DELETE" });
    aoMudar();
  };
  return (
    <section className="mt-12">
      <h2 className={subtitulo}>Comentários ({t.notas.length})</h2>
      <ol className="mt-4 grid gap-4">
        {t.notas.map((n, i) => (
          <li key={n.id} className="rounded-[1rem] border border-linha p-4 text-left">
            <p className="text-sm text-terra">
              {i + 1}. <mark className="grifo-nota">{n.trecho.length > 160 ? `${n.trecho.slice(0, 160)}…` : n.trecho}</mark>
            </p>
            <p className="mt-2 whitespace-pre-line text-terra-escura">{n.comentario}</p>
            <p className="mt-1 text-xs text-terra/70">{n.autor}</p>
            {podeApagar && (
              <button type="button" className="mt-2 text-sm text-[#b3402e] underline" onClick={() => apagar(n.id)}>
                Apagar comentário
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const ROTULO = { recusado: "Recusar", aprovado_modificacoes: "Aprovar com modificações", aprovado: "Aprovar integralmente" } as const;
type Decisao = keyof typeof ROTULO;

function Decisao({ id, aoDecidir }: { id: string; aoDecidir: () => void }) {
  const [parecer, setParecer] = useState("");
  const [escolha, setEscolha] = useState<Decisao | null>(null);
  const [erro, setErro] = useState("");
  async function confirmar() {
    if (!escolha) return;
    try {
      await api(`/conta/submissoes/${id}/decisao`, { method: "POST", json: { decisao: escolha, parecer } });
      aoDecidir();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    }
  }
  return (
    <section className="mt-12 grid gap-4 rounded-[1.5rem] bg-creme/60 p-6 text-left">
      <h2 className={subtitulo}>Decisão</h2>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-terra/80">Parecer para o autor (opcional)</span>
        <textarea className="campo" rows={5} maxLength={10000} value={parecer} onChange={(e) => setParecer(e.target.value)} />
      </label>
      {escolha ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-terra-escura">
            Confirmar: <strong>{ROTULO[escolha]}</strong>? O autor recebe a resposta por e-mail.
          </span>
          <button type="button" className="btn btn-lima" onClick={confirmar}>
            Sim, enviar
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setEscolha(null)}>
            Voltar
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {(Object.keys(ROTULO) as Decisao[]).map((d) => (
            <button key={d} type="button" className={d === "aprovado" ? "btn btn-lima" : "btn btn-ghost"} onClick={() => setEscolha(d)}>
              {ROTULO[d]}
            </button>
          ))}
        </div>
      )}
      {erro && <p className="text-[#b3402e]">{erro}</p>}
    </section>
  );
}

function NovaVersao({ id, parecer, aoEnviar }: { id: string; parecer: string; aoEnviar: () => void }) {
  const [fase, setFase] = useState<"" | "enviando">("");
  const [erro, setErro] = useState("");
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFase("enviando");
    setErro("");
    try {
      await api(`/conta/submissoes/${id}/versoes`, { method: "POST", body: new FormData(e.currentTarget) });
      aoEnviar();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar.");
    }
    setFase("");
  }
  return (
    <section className="mt-8 grid gap-4 rounded-[1.5rem] bg-lima/30 p-6 text-left">
      <h2 className={subtitulo}>Os organizadores pediram modificações</h2>
      {parecer && <p className="whitespace-pre-line text-terra-escura">{parecer}</p>}
      <p className="text-terra">Veja os trechos grifados abaixo, baixe o Word com os comentários, corrija e envie a nova versão.</p>
      <form onSubmit={enviar} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-terra/80">Versão corrigida (.docx, até 10 MB)</span>
          <input name="arquivo" type="file" required accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="campo" />
        </label>
        <button type="submit" className="btn btn-lima" disabled={fase === "enviando"}>
          {fase === "enviando" ? "Enviando…" : "Enviar nova versão"}
        </button>
      </form>
      {erro && <p className="text-[#b3402e]">{erro}</p>}
    </section>
  );
}

function Historico({ texto: t }: { texto: Texto }) {
  return (
    <section className="mt-12">
      <h2 className={subtitulo}>Histórico</h2>
      <ul className="mt-4 border-t border-linha">
        {t.rodadas.map((r) => (
          <li key={r.numero} className="grid gap-1 border-b border-linha py-4 text-left">
            <span className="font-semibold text-terra-escura">
              Versão {r.numero}: {SITUACAO[r.decisao] ?? r.decisao}
              {r.decidido && <span className="font-normal text-terra"> · {fmtData(r.decidido, { day: "numeric", month: "short", year: "numeric" })}</span>}
            </span>
            {r.parecer && <span className="whitespace-pre-line text-terra">{r.parecer}</span>}
            <a href={`/api/conta/submissoes/${t.id}/arquivo?versao=${r.numero}`} className="w-fit text-sm text-mar-escuro underline">
              {r.notas ? "Word desta versão com os comentários" : "Word desta versão"}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const CAMPOS_END: [keyof Endereco, string, string][] = [
  ["destinatario", "Quem recebe", "name"],
  ["cep", "CEP", "postal-code"],
  ["logradouro", "Rua / avenida", "address-line1"],
  ["numero", "Número", ""],
  ["complemento", "Complemento", "address-line2"],
  ["bairro", "Bairro", ""],
  ["cidade", "Cidade", "address-level2"],
  ["uf", "UF", "address-level1"],
  ["telefone", "Telefone", "tel"],
];

function Pagamento({ texto: t }: { texto: Texto }) {
  const [adicionais, setAdicionais] = useState(t.pedido?.adicionais ?? 0);
  const [fase, setFase] = useState<"" | "indo">("");
  const [erro, setErro] = useState("");
  const p = t.pedido;
  if (p?.status === "pago") {
    const e = p.endereco;
    return (
      <section className="mt-8 grid gap-2 rounded-[1.5rem] bg-lima/30 p-6 text-left">
        <h2 className={subtitulo}>Pagamento confirmado</h2>
        <p className="text-terra-escura">
          {fmtReais(p.valor)}
          {p.adicionais > 0 && ` · ${p.adicionais} exemplar(es) adicional(is)`}
          {p.pago && ` · ${fmtData(p.pago, { day: "numeric", month: "long", year: "numeric" })}`}
        </p>
        <p className="whitespace-pre-line text-terra">
          {`Entrega: ${e.destinatario}\n${e.logradouro}, ${e.numero}${e.complemento ? ` — ${e.complemento}` : ""}\n${e.bairro} — ${e.cidade}/${e.uf} — CEP ${e.cep}`}
        </p>
      </section>
    );
  }
  const cob = t.cobranca;
  if (!cob || cob.valor <= 0) return null;
  const total = cob.valor + adicionais * cob.adicional;
  async function pagar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const endereco = Object.fromEntries(CAMPOS_END.map(([k]) => [k, String(f.get(k) ?? "")]));
    setFase("indo");
    setErro("");
    try {
      const r = await api<{ link: string }>(`/conta/submissoes/${t.id}/pedido`, { method: "POST", json: { adicionais, endereco } });
      window.location.assign(r.link);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível abrir o pagamento.");
      setFase("");
    }
  }
  return (
    <section className="mt-8 grid gap-4 rounded-[1.5rem] bg-lima/30 p-6 text-left">
      <h2 className={subtitulo}>Texto aprovado: pagamento e entrega</h2>
      <p className="text-terra-escura">
        Publicação: <strong>{fmtReais(cob.valor)}</strong>
        {cob.inclusos > 0 && `, com ${cob.inclusos} exemplar(es) incluso(s)`}.
        {cob.adicional > 0 && ` Exemplar adicional: ${fmtReais(cob.adicional)} cada.`}
      </p>
      <form onSubmit={pagar} className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {CAMPOS_END.map(([k, rotulo, auto]) => (
            <label key={k} className={`grid gap-1 ${k === "logradouro" || k === "destinatario" ? "sm:col-span-2" : ""}`}>
              <span className="text-sm font-medium text-terra/80">
                {rotulo}
                {k === "complemento" && " (se houver)"}
              </span>
              <input name={k} className="campo" required={k !== "complemento"} maxLength={k === "uf" ? 2 : 200} autoComplete={auto || undefined} defaultValue={p?.endereco[k] ?? ""} />
            </label>
          ))}
        </div>
        {cob.adicional > 0 && (
          <label className="grid w-fit gap-1">
            <span className="text-sm font-medium text-terra/80">Exemplares adicionais</span>
            <input type="number" min={0} max={200} className="campo w-32" value={adicionais} onChange={(e) => setAdicionais(Math.min(200, Math.max(0, Math.floor(Number(e.target.value) || 0))))} />
          </label>
        )}
        <p className="text-lg text-terra-escura">
          Total: <strong>{fmtReais(total)}</strong>
        </p>
        <button type="submit" className="btn btn-lima w-fit" disabled={fase === "indo"}>
          {fase === "indo" ? "Abrindo o Mercado Pago…" : "Pagar com Mercado Pago (Pix ou cartão)"}
        </button>
        {erro && <p className="text-[#b3402e]">{erro}</p>}
        <p className="text-sm text-terra">O pagamento é feito na página segura do Mercado Pago. Depois você volta para cá e recebe a confirmação por e-mail.</p>
      </form>
    </section>
  );
}
