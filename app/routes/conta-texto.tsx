// Leitura e revisão de um texto enviado a uma chamada, como a "Revisão" do Word. Organizador: seleciona um trecho e
// comenta ou sugere alteração (trocar, excluir, incluir), responde e decide. Autor: depois da decisão vê os balões,
// responde, aceita ou rejeita cada sugestão e conclui: as aceitas entram sozinhas na nova versão.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link, redirect, useRevalidator } from "react-router";
import type { Route } from "./+types/conta-texto";
import { api, ApiError, fmtData, fmtReais, tituloSite } from "../api";
import { SITUACAO } from "./conta";

type Resposta = { id: string; autor: string; papel: string; texto: string; created_at: string };
type Nota = { id: string; p: number; inicio: number; fim: number; trecho: string; comentario: string; autor: string; tipo: "comentario" | "troca"; sugestao: string; estado: "aberta" | "aceita" | "recusada"; created_at: string; respostas: Resposta[] };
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
/** Envolve o trecho [inicio, fim) do bloco em elementos `tag` (um por pedaço de texto). */
function envolver(bloco: Element, inicio: number, fim: number, tag: string, classe: string, nota: string) {
  let pos = 0;
  for (const t of textos(bloco)) {
    const a = pos;
    const b = pos + t.length;
    pos = b;
    if (b <= inicio || a >= fim) continue;
    let alvo = t;
    if (inicio > a) alvo = alvo.splitText(inicio - a);
    if (fim < b) alvo.splitText(fim - Math.max(a, inicio));
    const m = document.createElement(tag);
    m.className = classe;
    m.dataset.nota = nota;
    alvo.parentNode!.insertBefore(m, alvo);
    m.appendChild(alvo);
  }
}
/** Põe o texto sugerido na posição `pos` do bloco (contada sem o que já foi incluído). */
function incluir(bloco: Element, pos: number, texto: string, classe: string, nota: string) {
  const el = document.createElement("ins");
  el.className = classe;
  el.dataset.nota = nota;
  el.textContent = texto;
  let p = 0;
  for (const t of textos(bloco)) {
    if (t.parentElement?.closest("ins")) continue;
    if (pos <= p + t.length) {
      const depois = pos - p < t.length ? t.splitText(pos - p) : t.nextSibling;
      // Depois de um trecho excluído, a inclusão vem logo após o riscado (como no Word).
      const pai = t.parentElement?.closest("del") && pos - p === t.length ? t.parentElement.closest("del")! : null;
      if (pai) pai.parentNode!.insertBefore(el, pai.nextSibling);
      else t.parentNode!.insertBefore(el, depois);
      return;
    }
    p += t.length;
  }
  bloco.appendChild(el);
}

type Selecao = { p: number; inicio: number; fim: number; trecho: string };
type Exibir = "marcacao" | "final" | "original";
const ordem = (a: Nota, b: Nota) => a.p - b.p || a.inicio - b.inicio || a.fim - b.fim;

export default function TextoEnviado({ loaderData: { texto: t } }: Route.ComponentProps) {
  const { revalidate } = useRevalidator();
  const artigo = useRef<HTMLElement>(null);
  const margem = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<Selecao | null>(null);
  const [form, setForm] = useState<"comentario" | "troca" | null>(null);
  const [aviso, setAviso] = useState("");
  const [ativa, setAtiva] = useState<string | null>(null);
  const [exibir, setExibir] = useState<Exibir>("marcacao");
  const [aba, setAba] = useState<keyof typeof ABAS>("revisao");
  const [folha, setFolha] = useState<Folha>(FOLHA_PADRAO);
  useEffect(() => {
    try {
      setFolha({ ...FOLHA_PADRAO, ...(JSON.parse(localStorage.getItem("folha-word") ?? "{}") as Partial<Folha>) });
    } catch {}
  }, []);
  const mudarFolha = (m: Partial<Folha>) =>
    setFolha((f) => {
      const n = { ...f, ...m };
      try {
        localStorage.setItem("folha-word", JSON.stringify(n));
      } catch {}
      return n;
    });
  const [tops, setTops] = useState<Record<string, number>>({});
  const [, redesenhar] = useState(0); // depois de marcar o texto (e ao mudar a janela), recalcula a altura dos balões
  const avaliando = t.papel === "organizador" && t.situacao === "enviado";
  const revisando = t.papel === "autor" && t.situacao === "aprovado_modificacoes";
  const notas = [...t.notas].sort(ordem);
  const abertas = notas.filter((n) => n.tipo === "troca" && n.estado === "aberta");

  // O HTML vem do servidor (worker/docx.ts: só marcas dele, texto escapado); as marcas de revisão entram por cima.
  useEffect(() => {
    const el = artigo.current;
    if (!el) return;
    el.innerHTML = t.html;
    const vivas = t.notas.filter((n) => !(n.tipo === "troca" && n.estado === "recusada"));
    for (const n of vivas) {
      const b = el.querySelector(`[data-p="${n.p}"]`);
      if (!b || n.fim <= n.inicio) continue;
      if (n.tipo === "troca") envolver(b, n.inicio, n.fim, "del", n.estado === "aceita" ? "rev-del rev-aceita" : "rev-del", n.id);
      else envolver(b, n.inicio, n.fim, "mark", "grifo-nota", n.id);
    }
    // Inclusões por último, do fim para o começo, para as posições não andarem.
    for (const n of [...vivas].filter((n) => n.tipo === "troca" && n.sugestao).sort((a, b) => b.p - a.p || b.fim - a.fim)) {
      const b = el.querySelector(`[data-p="${n.p}"]`);
      if (b) incluir(b, n.fim, n.sugestao, n.estado === "aceita" ? "rev-ins rev-aceita" : "rev-ins", n.id);
    }
    redesenhar((x) => x + 1);
  }, [t.html, t.notas]);
  useEffect(() => {
    const mudou = () => redesenhar((x) => x + 1);
    window.addEventListener("resize", mudou);
    document.fonts?.ready.then(mudou);
    return () => window.removeEventListener("resize", mudou);
  }, []);

  // Balões na margem, na altura do trecho (como no Word); um não cobre o outro.
  useLayoutEffect(() => {
    const el = artigo.current;
    const mg = margem.current;
    // Sem margem (sem notas ou tela estreita): balões na ordem, sem posição; só muda o estado se precisar (senão o efeito roda sem fim).
    if (!el || !mg || !window.matchMedia("(min-width: 64rem)").matches) return setTops((v) => (Object.keys(v).length ? {} : v));
    const base = mg.getBoundingClientRect().top;
    const novo: Record<string, number> = {};
    let livre = 0;
    for (const n of notas) {
      const alvo = el.querySelector(`[data-nota="${n.id}"]`) ?? el.querySelector(`[data-p="${n.p}"]`);
      const balao = mg.querySelector<HTMLElement>(`[data-balao="${n.id}"]`);
      if (!alvo || !balao) continue;
      const y = Math.max(alvo.getBoundingClientRect().top - base, livre);
      novo[n.id] = y;
      livre = y + balao.offsetHeight + 12;
    }
    setTops((v) => (JSON.stringify(v) === JSON.stringify(novo) ? v : novo));
  });

  // Destaca o trecho da nota ativa.
  useEffect(() => {
    artigo.current?.querySelectorAll(".rev-ativa").forEach((x) => x.classList.remove("rev-ativa"));
    if (ativa) artigo.current?.querySelectorAll(`[data-nota="${ativa}"]`).forEach((x) => x.classList.add("rev-ativa"));
  }, [ativa, t.notas]);

  function aoSelecionar() {
    if (!avaliando) return;
    const s = window.getSelection();
    if (!s || !s.rangeCount || !artigo.current) return;
    const r = s.getRangeAt(0);
    const b1 = (r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement)?.closest("[data-p]");
    const b2 = (r.endContainer.nodeType === 1 ? (r.endContainer as Element) : r.endContainer.parentElement)?.closest("[data-p]");
    if (!b1 || !artigo.current.contains(b1)) return;
    if (b1 !== b2) return setAviso("Selecione dentro de um único parágrafo.");
    if (r.startContainer.parentElement?.closest("ins") || r.endContainer.parentElement?.closest("ins")) return setAviso("Selecione no texto do autor, fora das inclusões sugeridas.");
    const inicio = posicao(b1, r.startContainer, r.startOffset);
    const fim = posicao(b1, r.endContainer, r.endOffset);
    const trecho = textos(b1).filter((x) => !x.parentElement?.closest("ins")).map((x) => x.data).join("").slice(inicio, fim);
    setAviso("");
    setSel({ p: Number(b1.getAttribute("data-p")), inicio, fim, trecho });
  }

  const irPara = (passo: 1 | -1) => {
    if (!notas.length) return;
    const i = notas.findIndex((n) => n.id === ativa);
    const n = notas[(i + passo + notas.length) % notas.length]!;
    setAtiva(n.id);
    artigo.current?.querySelector(`[data-nota="${n.id}"], [data-p="${n.p}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const decidir = async (id: string, acao: "aceitar" | "recusar" | "reabrir") => {
    try {
      await api(`/conta/submissoes/${t.id}/notas/${id}/${acao}`, { method: "POST" });
      revalidate();
    } catch (err) {
      setAviso(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    }
  };
  const ativaTroca = notas.find((n) => n.id === ativa && n.tipo === "troca");
  async function aceitarTodas() {
    for (const n of abertas) await api(`/conta/submissoes/${t.id}/notas/${n.id}/aceitar`, { method: "POST" }).catch(() => null);
    revalidate();
  }
  async function concluir() {
    if (!window.confirm("Gerar a nova versão com as sugestões aceitas e mandar para os organizadores?")) return;
    try {
      await api(`/conta/submissoes/${t.id}/concluir`, { method: "POST" });
      revalidate();
    } catch (err) {
      setAviso(err instanceof ApiError ? err.message : "Não foi possível concluir.");
    }
  }
  const comNotas = notas.length > 0;
  const [revisandoIA, setRevisandoIA] = useState(false);
  async function ortografia() {
    setRevisandoIA(true);
    setAviso("");
    try {
      const r = await api<{ sugestoes: number }>(`/conta/submissoes/${t.id}/ortografia`, { method: "POST" });
      setAviso(r.sugestoes ? `A revisão automática sugeriu ${r.sugestoes} correç${r.sugestoes > 1 ? "ões" : "ão"}. Confira nos balões: apague as que não servem.` : "A revisão automática não achou erros.");
      revalidate();
    } catch (err) {
      setAviso(err instanceof ApiError ? err.message : "A revisão automática falhou.");
    } finally {
      setRevisandoIA(false);
    }
  }

  return (
    <div className="container-site max-w-6xl pt-10 pb-40 sm:pt-14">
      <div className="max-w-3xl">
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
            {comNotas ? "Baixar o Word com a revisão" : "Baixar o Word"}
          </a>
        </div>

        {t.situacao === "aprovado" && (t.pedido?.status === "pago" || t.papel === "autor") && <Pagamento texto={t} />}

        {revisando && <NovaVersao id={t.id} parecer={t.rodadas[0]?.parecer ?? ""} aoEnviar={revalidate} />}

        <section className="mt-10 rounded-[1.5rem] bg-creme/60 p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">Resumo</h2>
          <p className="mt-2 whitespace-pre-line text-left text-terra-escura">{t.resumo}</p>
        </section>
      </div>

      <div className="faixa-revisao" role="toolbar" aria-label="Ferramentas do texto">
        <div className="faixa-abas" role="tablist" aria-label="Abas das ferramentas">
          {(["inicio", "layout", "revisao", "exibir"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? "faixa-aba faixa-aba-ativa" : "faixa-aba"} onClick={() => setAba(k)}>
              {ABAS[k]}
            </button>
          ))}
          {revisando && (
            <button type="button" className="btn btn-lima faixa-revisao-concluir" disabled={abertas.length > 0} title={abertas.length ? "Aceite ou rejeite todas as sugestões primeiro" : ""} onClick={concluir}>
              Concluir revisão{abertas.length ? ` (${abertas.length} pendente${abertas.length > 1 ? "s" : ""})` : ""}
            </button>
          )}
        </div>
        <div className="faixa-corpo">
          {aba === "inicio" && (
            <>
              <Grupo nome="Fonte">
                <Escolha rotulo="Fonte" valor={folha.fonte} muda={(v) => mudarFolha({ fonte: v })} opcoes={FONTES_FOLHA} />
                <Escolha rotulo="Tamanho" valor={String(folha.tamanho)} muda={(v) => mudarFolha({ tamanho: Number(v) })} opcoes={Object.fromEntries([10, 11, 12, 13, 14, 16].map((n) => [String(n), String(n)]))} />
              </Grupo>
              <Grupo nome="Parágrafo">
                <Escolha rotulo="Entre linhas" valor={String(folha.linhas)} muda={(v) => mudarFolha({ linhas: Number(v) })} opcoes={{ "1": "1,0", "1.15": "1,15", "1.5": "1,5", "2": "2,0" }} />
                <Escolha rotulo="Alinhamento" valor={folha.alinhar} muda={(v) => mudarFolha({ alinhar: v as Folha["alinhar"] })} opcoes={{ justify: "Justificado", left: "À esquerda" }} />
                <Escolha rotulo="Recuo da 1ª linha" valor={folha.recuo ? "1" : "0"} muda={(v) => mudarFolha({ recuo: v === "1" })} opcoes={{ "1": "1,25 cm", "0": "Sem recuo" }} />
              </Grupo>
              <Grupo nome="Navegar">
                <BotaoFaixa icone="anterior" rotulo="Anterior" desligado={!comNotas} onClick={() => irPara(-1)} />
                <BotaoFaixa icone="proximo" rotulo="Próximo" desligado={!comNotas} onClick={() => irPara(1)} />
              </Grupo>
            </>
          )}
          {aba === "layout" && (
            <>
              <Grupo nome="Página">
                <Escolha rotulo="Margens" valor={folha.margem} muda={(v) => mudarFolha({ margem: v as Folha["margem"] })} opcoes={{ abnt: "ABNT (3-2-3-2 cm)", normal: "Normal (2,5 cm)", estreita: "Estreita (1,27 cm)", larga: "Larga (3 cm)" }} />
                <Escolha rotulo="Papel" valor={folha.papel} muda={(v) => mudarFolha({ papel: v as Folha["papel"] })} opcoes={{ a4: "A4 (21 × 29,7 cm)", carta: "Carta (21,6 × 27,9 cm)", livro: "Livro (15 × 21 cm)" }} />
                <Escolha rotulo="Bordas da página" valor={folha.borda} muda={(v) => mudarFolha({ borda: v as Folha["borda"] })} opcoes={{ nenhuma: "Nenhuma", linha: "Linha fina", dupla: "Linha dupla" }} />
              </Grupo>
              <Grupo nome="Padrão">
                <button type="button" className="faixa-revisao-botao" onClick={() => mudarFolha(FOLHA_PADRAO)}>
                  <span>Voltar ao padrão ABNT</span>
                </button>
              </Grupo>
            </>
          )}
          {aba === "revisao" && (
            <>
              {avaliando && (
                <Grupo nome="Comentários">
                  <BotaoFaixa icone="balao" rotulo="Novo comentário" desligado={!sel || sel.fim <= sel.inicio} onClick={() => setForm("comentario")} />
                  <BotaoFaixa icone="lapis" rotulo="Sugerir alteração" desligado={!sel} onClick={() => setForm("troca")} />
                  <BotaoFaixa icone="abc" rotulo={revisandoIA ? "Revisando…" : "Ortografia (IA)"} desligado={revisandoIA} onClick={ortografia} />
                </Grupo>
              )}
              <Grupo nome="Navegar">
                <BotaoFaixa icone="anterior" rotulo="Anterior" desligado={!comNotas} onClick={() => irPara(-1)} />
                <BotaoFaixa icone="proximo" rotulo="Próximo" desligado={!comNotas} onClick={() => irPara(1)} />
              </Grupo>
              {revisando && (
                <Grupo nome="Alterações">
                  <BotaoFaixa icone="aceitar" rotulo="Aceitar" desligado={!ativaTroca || ativaTroca.estado !== "aberta"} onClick={() => ativaTroca && decidir(ativaTroca.id, "aceitar")} />
                  <BotaoFaixa icone="rejeitar" rotulo="Rejeitar" desligado={!ativaTroca || ativaTroca.estado !== "aberta"} onClick={() => ativaTroca && decidir(ativaTroca.id, "recusar")} />
                  <BotaoFaixa icone="todas" rotulo="Aceitar todas" desligado={!abertas.length} onClick={aceitarTodas} />
                </Grupo>
              )}
              <Grupo nome="Controle">
                <Escolha rotulo="Exibir" valor={exibir} muda={(v) => setExibir(v as Exibir)} opcoes={{ marcacao: "Marcação completa", final: "Sem marcação", original: "Original" }} />
              </Grupo>
            </>
          )}
          {aba === "exibir" && (
            <>
              <Grupo nome="Zoom">
                <BotaoFaixa icone="menos" rotulo="Diminuir" desligado={folha.zoom <= 0.6} onClick={() => mudarFolha({ zoom: Math.round((folha.zoom - 0.1) * 10) / 10 })} />
                <span className="faixa-zoom">{Math.round(folha.zoom * 100)}%</span>
                <BotaoFaixa icone="mais" rotulo="Aumentar" desligado={folha.zoom >= 2} onClick={() => mudarFolha({ zoom: Math.round((folha.zoom + 0.1) * 10) / 10 })} />
              </Grupo>
              <Grupo nome="Mostrar">
                <Escolha rotulo="Régua" valor={folha.regua ? "1" : "0"} muda={(v) => mudarFolha({ regua: v === "1" })} opcoes={{ "1": "Com régua", "0": "Sem régua" }} />
                <Escolha rotulo="Fundo" valor={folha.contraste ? "1" : "0"} muda={(v) => mudarFolha({ contraste: v === "1" })} opcoes={{ "0": "Papel branco", "1": "Alto contraste" }} />
              </Grupo>
            </>
          )}
        </div>
      </div>
      {avaliando && <p className="mt-3 max-w-3xl text-left text-sm text-terra">Selecione um trecho (ou clique num ponto do texto para incluir palavras) e use a faixa Revisão. No fim da página, escolha a decisão.</p>}
      {aviso && (
        <p role="alert" className="mt-4 text-[#b3402e]">
          {aviso}
        </p>
      )}

      <div className="revisao-grade mt-8">
        <div className={`mesa-word${folha.contraste ? " mesa-contraste" : ""}`}>
          <div className="folha-word" style={estiloFolha(folha)} data-borda={folha.borda}>
            {folha.regua && <div className="regua-word" aria-hidden />}
            <article ref={artigo} data-exibir={exibir} onMouseUp={aoSelecionar} onKeyUp={aoSelecionar} onTouchEnd={aoSelecionar} className="prosa texto-enviado" />
          </div>
        </div>
        {comNotas && (
          <div ref={margem} className="revisao-margem" aria-label="Comentários e sugestões">
            {notas.map((n) => (
              <Balao
                key={n.id}
                n={n}
                textoId={t.id}
                top={tops[n.id]}
                ativa={ativa === n.id}
                ativar={() => setAtiva(n.id)}
                podeApagar={avaliando}
                podeResponder={t.papel === "organizador" || t.situacao !== "enviado"}
                podeDecidir={revisando}
                decidir={decidir}
                aoMudar={revalidate}
              />
            ))}
          </div>
        )}
      </div>

      <div className="max-w-3xl">
        {avaliando && <Decisao id={t.id} aoDecidir={revalidate} />}
        {t.rodadas.length > 0 && <Historico texto={t} />}
      </div>

      {sel && form && (
        <NovaNota
          id={t.id}
          sel={sel}
          tipo={form}
          fechar={() => setForm(null)}
          aoSalvar={() => {
            setSel(null);
            revalidate();
          }}
        />
      )}
    </div>
  );
}

const subtitulo = "text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro";

// ---------- folha como no Word: só a forma de ver (o Word do autor não muda) ----------
const ABAS = { inicio: "Página Inicial", layout: "Layout", revisao: "Revisão", exibir: "Exibir" } as const;
type Folha = { fonte: string; tamanho: number; linhas: number; alinhar: "justify" | "left"; recuo: boolean; margem: "abnt" | "normal" | "estreita" | "larga"; papel: "a4" | "carta" | "livro"; borda: "nenhuma" | "linha" | "dupla"; zoom: number; regua: boolean; contraste: boolean };
const FOLHA_PADRAO: Folha = { fonte: "times", tamanho: 12, linhas: 1.5, alinhar: "justify", recuo: true, margem: "abnt", papel: "a4", borda: "nenhuma", zoom: 1, regua: true, contraste: false };
const FONTES_FOLHA: Record<string, string> = { times: "Times New Roman", arial: "Arial", garamond: "Garamond", site: "Fonte do site" };
const PILHA: Record<string, string> = { times: '"Times New Roman", Times, serif', arial: "Arial, Helvetica, sans-serif", garamond: '"EB Garamond", Garamond, serif', site: "inherit" };
const MARGENS = { abnt: ["3cm", "2cm", "2cm", "3cm"], normal: ["2.5cm", "2.5cm", "2.5cm", "2.5cm"], estreita: ["1.27cm", "1.27cm", "1.27cm", "1.27cm"], larga: ["3cm", "3cm", "3cm", "3cm"] } as const; // cima, direita, baixo, esquerda
const PAPEL = { a4: ["21cm", "29.7cm"], carta: ["21.59cm", "27.94cm"], livro: ["15cm", "21cm"] } as const;
const estiloFolha = (f: Folha) =>
  ({
    "--folha-largura": PAPEL[f.papel][0],
    "--folha-altura": PAPEL[f.papel][1],
    "--folha-fonte": PILHA[f.fonte] ?? "inherit",
    "--folha-tamanho": `${f.tamanho}pt`,
    "--folha-linhas": String(f.linhas),
    "--folha-alinhar": f.alinhar,
    "--folha-recuo": f.recuo ? "1.25cm" : "0",
    padding: MARGENS[f.margem].join(" "),
    zoom: f.zoom,
  }) as React.CSSProperties;
function Grupo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <div className="faixa-grupo" role="group" aria-label={nome}>
      <div className="faixa-grupo-itens">{children}</div>
      <span className="faixa-grupo-nome">{nome}</span>
    </div>
  );
}
function Escolha({ rotulo, valor, muda, opcoes }: { rotulo: string; valor: string; muda: (v: string) => void; opcoes: Record<string, string> }) {
  return (
    <label className="faixa-escolha">
      <span>{rotulo}</span>
      <select value={valor} onChange={(e) => muda(e.target.value)}>
        {Object.entries(opcoes).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

const ICONES: Record<string, string> = {
  balao: "M4 5h16v11H9l-5 4z",
  lapis: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  anterior: "M15 6l-6 6 6 6",
  proximo: "M9 6l6 6-6 6",
  aceitar: "M5 12l5 5 9-10",
  rejeitar: "M6 6l12 12M18 6L6 18",
  todas: "M3 12l4 4 7-8M11 15l2 2 8-9",
  menos: "M5 12h14",
  mais: "M12 5v14M5 12h14",
  abc: "M3 17l3-9 3 9M4 14h4M12 8v9h3a2.25 2.25 0 0 0 0-4.5H12M12 12.5h2.5a2.25 2.25 0 0 0 0-4.5H12M21 9.5a3 3 0 1 0 0 6",
};
function BotaoFaixa({ icone, rotulo, desligado, onClick }: { icone: string; rotulo: string; desligado?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="faixa-revisao-botao" disabled={desligado} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONES[icone]} />
      </svg>
      <span>{rotulo}</span>
    </button>
  );
}

const curto = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n)}…` : s);
function Balao(props: {
  n: Nota;
  textoId: string;
  top?: number;
  ativa: boolean;
  ativar: () => void;
  podeApagar: boolean;
  podeResponder: boolean;
  podeDecidir: boolean;
  decidir: (id: string, acao: "aceitar" | "recusar" | "reabrir") => void;
  aoMudar: () => void;
}) {
  const { n, textoId, top, ativa, ativar, podeApagar, podeResponder, podeDecidir, decidir, aoMudar } = props;
  const [resposta, setResposta] = useState("");
  const [respondendo, setRespondendo] = useState(false);
  const [erro, setErro] = useState("");
  const troca = n.tipo === "troca";
  async function responder(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/conta/submissoes/${textoId}/notas/${n.id}/respostas`, { method: "POST", json: { texto: resposta } });
      setResposta("");
      setRespondendo(false);
      aoMudar();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível responder.");
    }
  }
  const apagar = async () => {
    await api(`/conta/submissoes/${textoId}/notas/${n.id}`, { method: "DELETE" });
    aoMudar();
  };
  return (
    <div
      data-balao={n.id}
      onClick={ativar}
      className={`balao-revisao ${troca ? "balao-troca" : ""} ${ativa ? "balao-ativo" : ""} ${n.estado !== "aberta" ? "balao-decidido" : ""}`}
      style={top !== undefined ? { position: "absolute", top, insetInline: 0 } : undefined}
    >
      <p className="balao-cabeca">
        <strong>{n.autor}</strong> · {fmtData(n.created_at, { day: "numeric", month: "short" })}
      </p>
      {troca ? (
        <p className="balao-troca-texto">
          {n.trecho && n.sugestao ? (
            <>
              Substituir <del>{curto(n.trecho, 80)}</del> por <ins>{curto(n.sugestao, 80)}</ins>
            </>
          ) : n.trecho ? (
            <>
              Excluir <del>{curto(n.trecho, 80)}</del>
            </>
          ) : (
            <>
              Incluir <ins>{curto(n.sugestao, 80)}</ins>
            </>
          )}
        </p>
      ) : (
        <p className="text-xs text-terra/80">
          <mark className="grifo-nota">{curto(n.trecho)}</mark>
        </p>
      )}
      {n.comentario && <p className="mt-1 whitespace-pre-line">{n.comentario}</p>}
      {n.respostas.map((r) => (
        <div key={r.id} className="balao-resposta">
          <p className="balao-cabeca">
            <strong>{r.autor}</strong> · {fmtData(r.created_at, { day: "numeric", month: "short" })}
          </p>
          <p className="whitespace-pre-line">{r.texto}</p>
        </div>
      ))}
      {troca && n.estado !== "aberta" && (
        <p className={`balao-estado ${n.estado === "aceita" ? "text-[#2f7a46]" : "text-[#b3402e]"}`}>
          {n.estado === "aceita" ? "✓ Aceita" : "✗ Rejeitada"}
          {podeDecidir && (
            <button type="button" className="ml-2 underline" onClick={() => decidir(n.id, "reabrir")}>
              desfazer
            </button>
          )}
        </p>
      )}
      <div className="balao-acoes">
        {troca && podeDecidir && n.estado === "aberta" && (
          <>
            <button type="button" className="balao-aceitar" onClick={() => decidir(n.id, "aceitar")}>
              ✓ Aceitar
            </button>
            <button type="button" className="balao-rejeitar" onClick={() => decidir(n.id, "recusar")}>
              ✗ Rejeitar
            </button>
          </>
        )}
        {podeResponder && !respondendo && (
          <button type="button" onClick={() => setRespondendo(true)}>
            Responder
          </button>
        )}
        {podeApagar && (
          <button type="button" className="text-[#b3402e]" onClick={apagar}>
            Apagar
          </button>
        )}
      </div>
      {respondendo && (
        <form onSubmit={responder} className="mt-2 grid gap-2">
          <textarea className="campo text-sm" rows={2} maxLength={3000} required autoFocus placeholder="Sua resposta" value={resposta} onChange={(e) => setResposta(e.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className="btn btn-lima !px-3 !py-1 text-sm">
              Responder
            </button>
            <button type="button" className="btn btn-ghost !px-3 !py-1 text-sm" onClick={() => setRespondendo(false)}>
              Cancelar
            </button>
          </div>
          {erro && <p className="text-sm text-[#b3402e]">{erro}</p>}
        </form>
      )}
    </div>
  );
}

function NovaNota({ id, sel, tipo, fechar, aoSalvar }: { id: string; sel: Selecao; tipo: "comentario" | "troca"; fechar: () => void; aoSalvar: () => void }) {
  const [comentario, setComentario] = useState("");
  const [sugestao, setSugestao] = useState(sel.trecho);
  const [erro, setErro] = useState("");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/conta/submissoes/${id}/notas`, { method: "POST", json: { ...sel, tipo, comentario, sugestao: tipo === "troca" ? sugestao : "" } });
      window.getSelection()?.removeAllRanges();
      fechar();
      aoSalvar();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    }
  }
  return (
    <form onSubmit={salvar} className="surgir fixed inset-x-3 bottom-3 z-50 mx-auto grid max-w-2xl gap-3 rounded-[1.25rem] bg-papel p-5 shadow-[0_20px_50px_-15px_rgb(0_0_0/0.35),inset_0_0_0_1px_var(--color-linha)]">
      <p className={subtitulo}>{tipo === "troca" ? (sel.trecho ? "Sugerir alteração" : "Sugerir inclusão") : "Novo comentário"}</p>
      {sel.trecho && (
        <p className="line-clamp-2 text-left text-sm text-terra">
          Trecho: <mark className="grifo-nota">{sel.trecho}</mark>
        </p>
      )}
      {tipo === "troca" && (
        <label className="grid gap-1 text-left">
          <span className="text-sm font-medium text-terra/80">{sel.trecho ? "Trocar por (deixe vazio para excluir o trecho)" : "Texto a incluir neste ponto"}</span>
          <textarea className="campo" rows={2} maxLength={5000} autoFocus value={sugestao} onChange={(e) => setSugestao(e.target.value)} />
        </label>
      )}
      <label className="grid gap-1 text-left">
        {tipo === "troca" && <span className="text-sm font-medium text-terra/80">Comentário (opcional)</span>}
        <textarea className="campo" rows={tipo === "troca" ? 2 : 3} maxLength={3000} required={tipo === "comentario"} autoFocus={tipo === "comentario"} placeholder="Seu comentário" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-lima">
          {tipo === "troca" ? "Sugerir" : "Comentar"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={fechar}>
          Cancelar
        </button>
      </div>
      {erro && <p className="text-[#b3402e]">{erro}</p>}
    </form>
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
