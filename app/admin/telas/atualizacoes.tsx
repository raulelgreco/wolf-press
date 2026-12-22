import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api";
import { Campo, msgErro } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";
import { MARCA, versaoMudou } from "../../components/aviso-versao";

declare const __VERSAO__: { versao: string; data: string };
const LIMITE_S = 600;
const relogio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const RAIO = 52;
const VOLTA = 2 * Math.PI * RAIO;

/**
 * Contagem depois de "Atualizar agora": anel que se enche (estimativa de ~2 min, nunca passa de 92% antes da hora),
 * relógio no centro e as etapas acendendo. Quando o site novo aparece, o anel fecha e vira um ✓.
 */
function ContagemPublicacao({ s, noAr, demorou }: { s: number; noAr: boolean; demorou: boolean }) {
  const { t } = useT();
  const p = noAr ? 1 : Math.min(0.92, 1 - Math.exp(-s / 70));
  const etapa = noAr ? 4 : s >= 60 ? 2 : s >= 4 ? 1 : 0;
  const etapas = [t.etapaEnviada, t.etapaMontando, t.etapaPublicando, t.etapaNoAr];
  return (
    <section role="status" aria-live="polite" className="contagem cartao-painel grid justify-items-center gap-5 py-8 text-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r={RAIO} fill="none" strokeWidth="8" className="stroke-terra/10" />
          <circle
            cx="60"
            cy="60"
            r={RAIO}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={VOLTA}
            strokeDashoffset={VOLTA * (1 - p)}
            className={`contagem-anel ${demorou && !noAr ? "stroke-[#b3402e]" : noAr ? "stroke-lima" : "stroke-terra-escura"}`}
            data-fim={noAr || undefined}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          {noAr ? (
            <svg viewBox="0 0 24 24" className="contagem-ok size-20 rounded-full bg-lima p-4 text-terra-escura" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : (
            <span className="text-3xl font-semibold tabular-nums text-terra-escura">{relogio(s)}</span>
          )}
        </div>
      </div>
      <div className="grid gap-1">
        <h2 className="text-lg font-semibold text-terra-escura">{noAr ? t.publicadaNoAr : demorou ? t.publicacaoDemorou : t.publicandoTitulo}</h2>
        {!noAr && !demorou && <p className="text-sm text-terra/80">{t.publicandoDica}</p>}
      </div>
      <ol className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
        {etapas.map((nome, i) => (
          <li key={nome} className="contagem-etapa flex items-center gap-1.5" data-estado={i < etapa ? "feita" : i === etapa ? "agora" : "depois"}>
            <span className="contagem-ponto h-2 w-2 rounded-full" aria-hidden="true" />
            {nome}
          </li>
        ))}
      </ol>
    </section>
  );
}

type Consulta = {
  instalada: string;
  nova: { versao: string; data: string; notas: string } | null;
  erro?: string;
  modo?: "node" | "github";
  github?: { repo: string; last4: string } | null;
  historico?: { de: string; para: string; quando: string; resultado: string }[];
};

/**
 * Ferramentas → Atualizações: versão instalada e, se houver, a nova (assinatura conferida pelo servidor).
 * Node: troca a versão no próprio servidor. Cloudflare: grava a versão na cópia do site no GitHub e a Cloudflare publica.
 */
export function Atualizacoes() {
  const { t, data } = useT();
  const [c, setC] = useState<Consulta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [gh, setGh] = useState({ repo: "", chave: "" });
  // Depois de enviar ao GitHub: segundos desde o envio, até o /versao.json publicado mudar (versão nova no ar).
  const [espera, setEspera] = useState<number | null>(null);
  const [noAr, setNoAr] = useState(false);
  useEffect(() => {
    if (espera === null || noAr || espera >= LIMITE_S) return;
    const vez = setTimeout(async () => {
      if (espera % 5 === 4) {
        const d = await fetch("/versao.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (versaoMudou(__VERSAO__.versao, d)) {
          setNoAr(true);
          sessionStorage.setItem(MARCA, (d as { versao: string }).versao); // o aviso mostra a data da versão que passou a valer
          setTimeout(() => location.reload(), 2500);
        }
      }
      setEspera(espera + 1);
    }, 1000);
    return () => clearTimeout(vez);
  }, [espera, noAr]);
  const consultar = () => {
    setC(null);
    void api<Consulta>("/admin/atualizacoes").then(setC, () => setC({ instalada: "?", nova: null, erro: t.erroSalvar }));
  };
  useEffect(consultar, []);

  async function acao(caminho: string, sucesso: (r: { versao: string; mantidos?: string[] }) => string, recarregar: boolean) {
    setOcupado(true);
    setMsg(null);
    try {
      const r = await api<{ versao: string; mantidos?: string[] }>(caminho, { method: "POST" });
      setMsg({ ok: true, texto: sucesso(r) });
      // Node: o servidor religa na versão nova; espera um pouco e consulta de novo.
      if (recarregar) setTimeout(() => location.reload(), 8000);
      else setEspera(0); // GitHub: a Cloudflare publica sozinha; conta até a versão nova aparecer
    } catch (e) {
      setMsg({ ok: false, texto: msgErro(e) });
    } finally {
      if (!recarregar) setOcupado(false);
    }
  }
  const node = c?.modo === "node";
  const atualizar = () =>
    acao(
      "/admin/atualizacoes/aplicar",
      (r) => (node ? t.atualizandoAgora : t.enviadaAoGitHub.replace("{v}", r.versao) + (r.mantidos?.length ? ` ${t.arquivosMantidos} ${r.mantidos.join(", ")}` : "")),
      node,
    );

  async function ligarGitHub(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setMsg(null);
    try {
      await api("/admin/atualizacoes/github", { method: "PUT", body: JSON.stringify(gh) });
      setGh({ repo: "", chave: "" });
      consultar();
    } catch (err) {
      setMsg({ ok: false, texto: msgErro(err) });
    } finally {
      setOcupado(false);
    }
  }
  const desligarGitHub = async () => {
    await api("/admin/atualizacoes/github", { method: "DELETE" });
    consultar();
  };

  const podeAtualizar = node || !!c?.github;
  const voltavel = c?.historico?.find((h) => h.resultado === "enviada ao GitHub");
  return (
    <>
      <Cabeca titulo={t.atualizacoes} />
      <div className="max-w-2xl space-y-5">
        {!c ? (
          <p className="text-terra/70">{t.consultandoVersoes}</p>
        ) : (
          <>
            <p>
              {t.versaoInstalada}: <strong>{c.instalada}</strong>
            </p>
            {c.nova ? (
              <section className="cartao-painel grid gap-3">
                <h2 className="font-semibold text-terra-escura">
                  {t.versaoNova}: {c.nova.versao} <span className="text-sm font-normal text-terra/70">({data(c.nova.data)})</span>
                </h2>
                <pre className="whitespace-pre-wrap font-[inherit] text-sm text-terra/80">{c.nova.notas}</pre>
                <p className="text-sm text-terra/70">{node ? t.atualizarDica : t.atualizarDicaGitHub}</p>
                {podeAtualizar ? (
                  <button className="btn w-fit" disabled={ocupado || espera !== null} onClick={atualizar}>
                    {ocupado ? t.atualizandoAgora : t.atualizarAgora}
                  </button>
                ) : (
                  <p className="text-sm">{t.ligueGitHubPrimeiro}</p>
                )}
              </section>
            ) : (
              !c.erro && <p role="status">{t.sistemaEmDia}</p>
            )}
            {c.erro && <p className="text-sm text-[#b3402e]">{c.erro}</p>}
            {espera !== null && <ContagemPublicacao s={espera} noAr={noAr} demorou={espera >= LIMITE_S} />}
            {msg && (
              <p role="status" className={`text-sm ${msg.ok ? "text-terra-escura" : "text-[#b3402e]"}`}>
                {msg.texto}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-ghost" onClick={consultar}>
                {t.consultarDeNovo}
              </button>
              {voltavel && (
                <button className="btn btn-ghost" disabled={ocupado} onClick={() => acao("/admin/atualizacoes/voltar", (r) => t.voltouPara.replace("{v}", r.versao), false)}>
                  {t.voltarVersao.replace("{v}", voltavel.de)}
                </button>
              )}
            </div>

            {!node && (
              <section className="cartao-painel grid gap-3">
                <h2 className="font-semibold text-terra-escura">{t.copiaGitHub}</h2>
                {c.github ? (
                  <>
                    <p className="text-sm">
                      {t.copiaLigada} <strong>{c.github.repo}</strong> ({t.chaveTerminadaEm} …{c.github.last4})
                    </p>
                    <button className="btn btn-ghost w-fit" onClick={desligarGitHub}>
                      {t.desligarCopia}
                    </button>
                  </>
                ) : (
                  <form className="grid gap-3" onSubmit={ligarGitHub}>
                    <p className="text-sm text-terra/80">{t.copiaGitHubDica}</p>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-terra/80">
                      <li>{t.copiaPasso1}</li>
                      <li>{t.copiaPasso2}</li>
                      <li>{t.copiaPasso3}</li>
                    </ol>
                    <Campo label={t.copiaRepo}>
                      <input className="campo font-mono" required placeholder="dono/nome" value={gh.repo} onChange={(e) => setGh({ ...gh, repo: e.target.value })} />
                    </Campo>
                    <Campo label={t.copiaChave}>
                      <input className="campo font-mono" type="password" autoComplete="off" required value={gh.chave} onChange={(e) => setGh({ ...gh, chave: e.target.value })} />
                    </Campo>
                    <button className="btn w-fit" disabled={ocupado}>
                      {t.ligarCopia}
                    </button>
                  </form>
                )}
              </section>
            )}

            {!!c.historico?.length && (
              <section className="grid gap-2">
                <h2 className="font-semibold text-terra-escura">{t.historicoAtualizacoes}</h2>
                <ul className="space-y-1 text-sm text-terra/80">
                  {c.historico.map((h, i) => (
                    <li key={i}>
                      {data(h.quando)}: {h.de} → {h.para} · {h.resultado}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
