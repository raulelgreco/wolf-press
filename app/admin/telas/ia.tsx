import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api";
import { Campo, Confirmar, msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

// ---------- tradução automática (chaves de IA) ----------
export type ChaveIA = { id: string; provider: string; model: string; last4: string; created_at: string };
export const PROVEDORES = [
  { id: "anthropic", nome: "Anthropic (Claude)", exemplo: "claude-opus-5-5" },
  { id: "openai", nome: "OpenAI", exemplo: "" },
  { id: "gemini", nome: "Google Gemini", exemplo: "" },
  { id: "groq", nome: "Groq", exemplo: "" },
  { id: "nvidia", nome: "NVIDIA", exemplo: "" },
  { id: "zai", nome: "Z.ai", exemplo: "glm-4.7-flash" },
] as const;

export function Traducao() {
  const { t } = useT();
  const avisar = useAviso();
  const [info, setInfo] = useState<{ keys: ChaveIA[]; kek: boolean; pendentes: number } | null>(null);
  const [f, setF] = useState({ provider: "anthropic", key: "", model: "claude-opus-5-5" });
  const [modelos, setModelos] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState<"" | "testar" | "salvar" | "rodar">("");
  const carregar = () => api<NonNullable<typeof info>>("/admin/ai").then(setInfo);
  useEffect(() => void carregar(), []);

  async function testar() {
    setOcupado("testar");
    try {
      const r = await api<{ models: string[] }>("/admin/ai/test", { method: "POST", json: { provider: f.provider, key: f.key } });
      setModelos(r.models);
      avisar(t.chaveAceita(r.models.length));
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setOcupado("");
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setOcupado("salvar");
    try {
      await api("/admin/ai/keys", { method: "POST", json: f });
      avisar(t.chaveSalva);
      setF((x) => ({ ...x, key: "" }));
      setModelos([]);
      void carregar();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
    } finally {
      setOcupado("");
    }
  }

  async function rodar() {
    setOcupado("rodar");
    try {
      const r = await api<{ feitas: number; pendentes: number }>("/admin/ai/run", { method: "POST" });
      avisar(r.feitas ? t.traducoesFeitas(r.feitas, r.pendentes) : t.nenhumaTraducao, { erro: !r.feitas });
      void carregar();
    } catch (err) {
      avisar(msgErro(err), { erro: true });
    } finally {
      setOcupado("");
    }
  }

  if (!info) return null;
  return (
    <div className="grid max-w-3xl gap-8">
      <Cabeca titulo={t.iaTraducao} />
      <p className="text-terra">
        {t.iaDica}
      </p>
      {!info.kek && (
        <p role="alert" className="rounded-2xl bg-[#f3c7bd] p-4 text-terra-escura">
          {t.faltaKek}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-creme p-5">
        <p>
          <strong className="text-terra-escura">{info.pendentes}</strong> {t.traducoesPendentes(info.pendentes)}
        </p>
        <button className="btn" onClick={rodar} disabled={!!ocupado || !info.keys.length || !info.pendentes}>
          {ocupado === "rodar" ? t.traduzindo : t.traduzirAgora}
        </button>
      </div>

      <section>
        <h2 className="mb-3 font-semibold text-terra-escura">{t.chavesCadastradas}</h2>
        {info.keys.length === 0 ? (
          <p className="text-terra/80">{t.nenhumaChave}</p>
        ) : (
          <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
            {info.keys.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span>
                  <span className="font-medium">{PROVEDORES.find((p) => p.id === k.provider)?.nome ?? k.provider}</span>
                  <span className="block text-sm text-terra/75">
                    {k.model} · {t.chaveTerminada(k.last4)}
                  </span>
                </span>
                <Confirmar
                  onConfirm={async () => {
                    await api(`/admin/ai/keys/${k.id}`, { method: "DELETE" });
                    avisar(t.chaveRemovida);
                    void carregar();
                  }}
                >
                  {t.remover}
                </Confirmar>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={salvar} className="grid gap-4 cartao-painel">
        <h2 className="font-semibold text-terra-escura">{t.adicionarChave}</h2>
        <Campo label={t.provedor}>
          <select
            className="campo"
            value={f.provider}
            onChange={(e) => {
              const p = PROVEDORES.find((x) => x.id === e.target.value);
              setF({ provider: e.target.value, key: f.key, model: p?.exemplo ?? "" });
              setModelos([]);
            }}
          >
            {PROVEDORES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label={t.chaveApi} dica={t.chaveApiDica}>
          <input className="campo font-mono" type="password" autoComplete="off" required value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} />
        </Campo>
        <Campo label={t.modelo} dica={modelos.length ? t.modeloLista : t.modeloTestar}>
          <input className="campo font-mono" list="modelos-ia" required value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} />
          <datalist id="modelos-ia">
            {modelos.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Campo>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost" onClick={testar} disabled={!!ocupado || f.key.length < 8}>
            {ocupado === "testar" ? t.testando : t.testarChave}
          </button>
          <button className="btn" disabled={!!ocupado || !info.kek}>
            {ocupado === "salvar" ? t.salvando : t.salvarChave}
          </button>
        </div>
      </form>
    </div>
  );
}
