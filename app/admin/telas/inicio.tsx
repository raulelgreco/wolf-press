import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError } from "../../api";
import { msgErro, tamanho, useAviso } from "../../components/admin-ui";
import { useT } from "../idioma";
import { hrefDe, type Rota } from "../menu";
import { Cabeca } from "../ui";
import { slugify } from "../util";

// ---------- Painel inicial: os blocos do WordPress (Agora, Atividade, Rascunho rápido…) ----------
export type Resumo = {
  posts: { publicadas: number | null; agendadas: number | null; rascunhos: number | null };
  visitas: number;
  maisLidas: { id: string; title: string; slug: string; views: number }[];
  agendadas: { id: string; title: string; published_at: string }[];
  recentes: { id: string; title: string; slug: string; published_at: string }[];
  rascunhos: { id: string; title: string; updated_at: string }[];
  naoLidas: number;
  ultimas: { id: string; name: string; body: string; created_at: string; read: number }[];
  itens: { id: string; title: string; n: number }[];
  lixeira: number;
  imagens: { n: number; bytes: number };
  pendentes: number;
};
type Dia = { dia: string; visitas: number; paginas: number };

const CHAVE_BLOCOS = "painel:blocos";
const lerRecolhidos = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_BLOCOS) ?? "[]") as string[];
  } catch {
    return [];
  }
};

/** Bloco do painel com título e botão de recolher (lembrado neste navegador). */
function Bloco({ id, titulo, recolhidos, alternar, children }: { id: string; titulo: string; recolhidos: string[]; alternar: (id: string) => void; children: ReactNode }) {
  const { t } = useT();
  const fechado = recolhidos.includes(id);
  return (
    <section className="cartao-painel min-w-0">
      <h2 className="flex items-center justify-between gap-3 font-semibold text-terra-escura">
        {titulo}
        <button type="button" onClick={() => alternar(id)} aria-expanded={!fechado} title={fechado ? t.mostrarBloco : t.recolherBloco} className="grid size-8 place-items-center rounded-full text-terra/70 hover:bg-creme">
          <span aria-hidden className={`transition-transform duration-150 ${fechado ? "-rotate-90" : ""}`}>
            ▾
          </span>
          <span className="sr-only">{fechado ? t.mostrarBloco : t.recolherBloco}</span>
        </button>
      </h2>
      {!fechado && <div className="mt-4">{children}</div>}
    </section>
  );
}

const Linha = ({ href, rotulo, valor }: { href: string; rotulo: string; valor: string | number }) => (
  <li>
    <a href={href} className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-creme">
      <span className="text-terra/85">{rotulo}</span>
      <span className="font-semibold text-terra-escura tabular-nums">{valor}</span>
    </a>
  </li>
);

export function Inicio() {
  const { t, data, numero } = useT();
  const [r, setR] = useState<Resumo | null>(null);
  const [semana, setSemana] = useState<Dia[]>([]);
  const [recolhidos, setRecolhidos] = useState<string[]>(lerRecolhidos);
  const carregar = () => api<Resumo>("/admin/resumo").then(setR);
  const [versaoNova, setVersaoNova] = useState<string | null>(null);
  useEffect(() => void api<{ nova: string | null }>("/admin/atualizacoes/aviso").then((v) => setVersaoNova(v.nova)).catch(() => {}), []);
  useEffect(() => {
    void carregar();
    void api<{ porDia: Dia[] }>("/admin/estatisticas?dias=7").then((s) => setSemana(s.porDia));
  }, []);
  const alternar = (id: string) =>
    setRecolhidos((x) => {
      const novo = x.includes(id) ? x.filter((y) => y !== id) : [...x, id];
      localStorage.setItem(CHAVE_BLOCOS, JSON.stringify(novo));
      return novo;
    });
  if (!r) return null;
  const n = (x: number | null | undefined) => numero(x ?? 0);
  const h = (x: Rota) => hrefDe(x);
  const b = { recolhidos, alternar };

  // Os 7 dias, inclusive os sem visita.
  const mapa = new Map(semana.map((d) => [d.dia, d]));
  const dias = Array.from({ length: 7 }, (_, i) => {
    const dia = new Date(Date.now() - 3 * 3_600_000 - (6 - i) * 86_400_000).toISOString().slice(0, 10);
    return { dia, visitas: mapa.get(dia)?.visitas ?? 0 };
  });
  const maxDia = Math.max(1, ...dias.map((d) => d.visitas));
  const totalSemana = dias.reduce((s, d) => s + d.visitas, 0);

  return (
    <div className="grid max-w-6xl gap-6">
      <Cabeca titulo={t.painel}>
        <a className="btn" href={h({ tela: "materias", sub: "nova" })}>
          {t.adicionarNova}
        </a>
      </Cabeca>
      {versaoNova && (
        <p role="status" className="cartao-painel flex flex-wrap items-center gap-3">
          {t.haVersaoNova.replace("{v}", versaoNova)}
          <a className="btn" href={h({ tela: "ferramentas", sub: "atualizacoes" })}>
            {t.verAtualizacao}
          </a>
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <Bloco id="agora" titulo={t.agora} {...b}>
            <ul className="grid gap-0.5 text-sm sm:grid-cols-2 sm:gap-x-4">
              <Linha href={h({ tela: "materias" })} rotulo={t.publicadas} valor={n(r.posts.publicadas)} />
              <Linha href={h({ tela: "materias" })} rotulo={t.agendadas} valor={n(r.posts.agendadas)} />
              <Linha href={h({ tela: "materias" })} rotulo={t.rascunhos} valor={n(r.posts.rascunhos)} />
              <Linha href={h({ tela: "mensagens" })} rotulo={t.mensagensNaoLidas} valor={n(r.naoLidas)} />
              {r.itens.map((p) => (
                <Linha key={p.id} href={h({ tela: "itens", id: p.id })} rotulo={p.title} valor={n(p.n)} />
              ))}
              <Linha href={h({ tela: "midia" })} rotulo={t.imagensTamanho(tamanho(r.imagens.bytes))} valor={n(r.imagens.n)} />
              <Linha href={h({ tela: "configuracoes", sub: "ia" })} rotulo={t.traducoesPendentesRot} valor={n(r.pendentes)} />
              <Linha href={h({ tela: "ferramentas", sub: "lixeira" })} rotulo={t.naLixeira} valor={n(r.lixeira)} />
              <Linha href={h({ tela: "painel", sub: "estatisticas" })} rotulo={t.leiturasMaterias} valor={n(r.visitas)} />
            </ul>
          </Bloco>
          <Bloco id="atividade" titulo={t.atividade} {...b}>
            <div className="grid gap-5 text-sm">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-mar-escuro">{t.publicacaoEmBreve}</h3>
                {r.agendadas.length === 0 ? (
                  <p className="text-terra/75">{t.nadaAgendado}</p>
                ) : (
                  <ul className="grid gap-1.5">
                    {r.agendadas.map((p) => (
                      <li key={p.id} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3">
                        <span className="text-terra/70 tabular-nums">{data(p.published_at, { dateStyle: "short", timeStyle: "short" })}</span>
                        <a className="link truncate" href={h({ tela: "materias", sub: "editar", id: p.id })}>
                          {p.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-mar-escuro">{t.publicadasRecentemente}</h3>
                {r.recentes.length === 0 ? (
                  <p className="text-terra/75">{t.nadaPublicado}</p>
                ) : (
                  <ul className="grid gap-1.5">
                    {r.recentes.map((p) => (
                      <li key={p.id} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3">
                        <span className="text-terra/70 tabular-nums">{data(p.published_at, { dateStyle: "short" })}</span>
                        <a className="link truncate" href={h({ tela: "materias", sub: "editar", id: p.id })}>
                          {p.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Bloco>
          <Bloco id="mais-lidas" titulo={t.maisLidas} {...b}>
            {r.maisLidas.length === 0 ? (
              <p className="text-sm text-terra/80">{t.semLeituras}</p>
            ) : (
              <ol className="grid gap-4 text-sm">
                {r.maisLidas.map((p, i) => (
                  <li key={p.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.75rem] items-start gap-x-3">
                    <span className="font-bold text-mar-escuro tabular-nums">{i + 1}</span>
                    <span className="min-w-0">
                      <a className="link line-clamp-2 font-medium leading-snug [overflow-wrap:anywhere]" href={`/materias/${p.slug}`} target="_blank" rel="noreferrer" title={p.title}>
                        {p.title}
                      </a>
                      <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-creme">
                        <span className="block h-full rounded-full bg-lima" style={{ width: `${Math.max(4, Math.round((p.views / Math.max(1, r.maisLidas[0]!.views)) * 100))}%` }} />
                      </span>
                    </span>
                    <span className="justify-self-end rounded-full bg-creme px-2 py-0.5 text-xs font-semibold text-terra-escura tabular-nums">{numero(p.views)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Bloco>
        </div>
        <div className="grid gap-6">
          <Bloco id="rascunho" titulo={t.rascunhoRapido} {...b}>
            <RascunhoRapido rascunhos={r.rascunhos} onSalvo={() => void carregar()} />
          </Bloco>
          <Bloco id="visitas" titulo={t.visitasSemana} {...b}>
            <p className="mb-3 text-sm text-terra/80">{t.visitasNaSemana(totalSemana)}</p>
            <div className="flex h-28 items-end gap-2" role="img" aria-label={t.visitasNaSemana(totalSemana)}>
              {dias.map((d) => (
                <span key={d.dia} className="grid h-full flex-1 grid-rows-[1fr_auto] gap-1 text-center text-[0.68rem] text-terra/70" title={`${data(d.dia + "T12:00:00", { weekday: "long" })}: ${d.visitas}`}>
                  <span className="flex items-end">
                    <span className="block w-full rounded-t-md bg-lima" style={{ height: `${d.visitas ? Math.max(4, (d.visitas / maxDia) * 100) : 0}%` }} />
                  </span>
                  {data(d.dia + "T12:00:00", { weekday: "short" })}
                </span>
              ))}
            </div>
            <a className="link mt-3 inline-block text-sm" href={h({ tela: "painel", sub: "estatisticas" })}>
              {t.verEstatisticas}
            </a>
          </Bloco>
          <Bloco id="mensagens" titulo={t.mensagensRecentes} {...b}>
            {r.ultimas.length === 0 ? (
              <p className="text-sm text-terra/80">{t.nenhumaMensagem}</p>
            ) : (
              <ul className="grid gap-3 text-sm">
                {r.ultimas.map((m) => (
                  <li key={m.id} className="min-w-0 [overflow-wrap:anywhere]">
                    <p className={m.read ? "" : "font-semibold"}>
                      {!m.read && <span className="mr-2 inline-block size-2 rounded-full bg-lima" aria-label={t.naoLida} />}
                      {m.name} <span className="font-normal text-terra/75">· {data(m.created_at, { dateStyle: "short" })}</span>
                    </p>
                    <p className="line-clamp-2 text-terra/85">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <a className="link mt-3 inline-block text-sm" href={h({ tela: "mensagens" })}>
              {t.verMensagens}
            </a>
          </Bloco>
        </div>
      </div>
    </div>
  );
}

function RascunhoRapido({ rascunhos, onSalvo }: { rascunhos: Resumo["rascunhos"]; onSalvo: () => void }) {
  const { t, data } = useT();
  const avisar = useAviso();
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    setSalvando(true);
    const base = slugify(titulo) || "rascunho";
    const json = (slug: string) => ({ title: titulo.trim(), slug, body: texto, published: false });
    try {
      // Endereço já usado: tenta de novo com um sufixo (o rascunho pode ser renomeado depois).
      await api("/admin/posts", { method: "POST", json: json(base) }).catch((err) =>
        err instanceof ApiError && err.status === 409 ? api("/admin/posts", { method: "POST", json: json(`${base}-${Date.now().toString(36)}`.slice(0, 120)) }) : Promise.reject(err),
      );
      setTitulo("");
      setTexto("");
      avisar(t.rascunhoSalvo);
      onSalvo();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
    } finally {
      setSalvando(false);
    }
  }
  return (
    <form onSubmit={salvar} className="grid gap-3">
      <input className="campo" placeholder={t.titulo} aria-label={t.titulo} maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <textarea className="campo" rows={4} placeholder={t.oQueEstaPensando} aria-label={t.texto} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button className="btn w-fit" disabled={salvando || !titulo.trim()}>
        {salvando ? t.salvando : t.salvarRascunho}
      </button>
      {rascunhos.length > 0 && (
        <div className="mt-2 border-t border-linha pt-3 text-sm">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-mar-escuro">{t.seusRascunhos}</h3>
          <ul className="grid gap-1.5">
            {rascunhos.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <a className="link truncate" href={hrefDe({ tela: "materias", sub: "editar", id: p.id })}>
                  {p.title}
                </a>
                <span className="shrink-0 text-terra/70">{data(p.updated_at, { dateStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
