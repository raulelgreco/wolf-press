import { useEffect, useState } from "react";
import { api, type Config } from "../../api";
import { esquecerDadosSite, msgErro, useAviso } from "../../components/admin-ui";
import { DICT, LANGS } from "../../i18n";
import { ROTA_SECAO, type SecaoId } from "../../secoes";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Secoes = Config["secoes"];
// Frase de abertura padrão (dicionário do site) das seções que têm uma; as outras não mostram o campo.
const FRASE: Partial<Record<SecaoId, "acervoTexto" | "artigosTexto" | "atuacaoTexto" | "palestrasTexto" | "projetosTexto">> = {
  noticias: "acervoTexto",
  publicacoes: "artigosTexto",
  atuacao: "atuacaoTexto",
  palestras: "palestrasTexto",
  projetos: "projetosTexto",
};
const FIXAS: SecaoId[] = ["inicio", "noticias"];

/** Aparência → Menu e seções: ordem no menu, ligada/desligada, nome e frase de abertura por idioma. */
export function SecoesTela() {
  const { t } = useT();
  const avisar = useAviso();
  const [s, setS] = useState<Secoes | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => void api<Config>("/admin/config").then((c) => setS(c.secoes)), []);
  if (!s) return null;

  const mover = (i: number, d: -1 | 1) => {
    const ordem = [...s.ordem];
    [ordem[i], ordem[i + d]] = [ordem[i + d]!, ordem[i]!];
    setS({ ...s, ordem });
  };
  const mudar = (id: SecaoId, x: Partial<Secoes["itens"][SecaoId]>) => setS({ ...s, itens: { ...s.itens, [id]: { ...s.itens[id], ...x } } });

  async function salvar() {
    setSalvando(true);
    try {
      await api("/admin/config/secoes", { method: "PUT", json: s });
      esquecerDadosSite();
      avisar(t.secoesSalvas);
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid max-w-5xl gap-5">
      <Cabeca titulo={t.menuESecoes} />
      <p className="max-w-3xl text-sm text-terra/75">{t.secoesDica}</p>
      <ol className="grid gap-3">
        {s.ordem.map((id, i) => {
          const it = s.itens[id];
          const fixa = FIXAS.includes(id);
          const padrao = DICT.pt[ROTA_SECAO[id].rotulo];
          const frase = FRASE[id];
          return (
            <li key={id} className={`cartao-painel grid gap-3 ${!fixa && !it.ativa ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-6 text-sm font-bold text-terra/60 tabular-nums">{i + 1}</span>
                <strong className="font-semibold text-terra-escura">{it.nome.pt || padrao}</strong>
                <code className="text-xs text-terra/60">{ROTA_SECAO[id].to}</code>
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-mar)]"
                    checked={fixa || it.ativa}
                    disabled={fixa}
                    onChange={(e) => mudar(id, { ativa: e.target.checked })}
                  />
                  {fixa ? t.secaoSempre : t.secaoLigada}
                </label>
                <span className="flex gap-1">
                  <button type="button" className="btn btn-ghost !min-h-9 !px-3 text-sm" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`${t.subirItem}: ${it.nome.pt || padrao}`}>
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !min-h-9 !px-3 text-sm"
                    disabled={i === s.ordem.length - 1}
                    onClick={() => mover(i, 1)}
                    aria-label={`${t.descerItem}: ${it.nome.pt || padrao}`}
                  >
                    ↓
                  </button>
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                {LANGS.map((l) => (
                  <label key={l} className="relative">
                    <span aria-hidden className="pointer-events-none absolute top-1.5 right-3 text-[0.65rem] font-bold uppercase tracking-wider text-terra/60">
                      {l}
                    </span>
                    <input
                      className="campo w-full"
                      aria-label={`${t.nomeDaSecao} (${l}) — ${it.nome.pt || padrao}`}
                      placeholder={DICT[l][ROTA_SECAO[id].rotulo]}
                      maxLength={40}
                      value={it.nome[l]}
                      onChange={(e) => mudar(id, { nome: { ...it.nome, [l]: e.target.value } })}
                    />
                  </label>
                ))}
              </div>
              {frase && (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-terra-escura">{t.fraseDaSecao}</summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {LANGS.map((l) => (
                      <label key={l} className="relative">
                        <span aria-hidden className="pointer-events-none absolute top-1.5 right-3 text-[0.65rem] font-bold uppercase tracking-wider text-terra/60">
                          {l}
                        </span>
                        <textarea
                          className="campo min-h-20 w-full"
                          aria-label={`${t.fraseDaSecao} (${l}) — ${it.nome.pt || padrao}`}
                          placeholder={DICT[l][frase]}
                          maxLength={200}
                          value={it.texto[l]}
                          onChange={(e) => mudar(id, { texto: { ...it.texto, [l]: e.target.value } })}
                        />
                      </label>
                    ))}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      <button className="btn w-fit" disabled={salvando} onClick={() => void salvar()}>
        {salvando ? t.salvando : t.salvar}
      </button>
    </div>
  );
}
